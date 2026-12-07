/**
 * The plan engine: pure and deterministic. No clock, no database, no platform imports.
 *
 * Rules (Prompt 3.3):
 *  - essentials (medication, meals, items marked essential) are always kept;
 *  - every item has a point cost; in lighter modes tasks are shortened and anything that
 *    still does not fit is MOVED to the next day, never deleted;
 *  - a rest block is inserted after 90 minutes of demand;
 *  - Full days keep 3 points in reserve;
 *  - two high-cost items are never scheduled back to back (unless both are fixed);
 *  - severe pain yesterday lowers the mode by one step, at most.
 */
import {
  DAY_MODES,
  type CheckIn,
  type DayMode,
  type DayString,
  type EpochMs,
  type PainEntry,
  type PlanDemand,
  type PlanItem,
  type PlanItemKind,
  type PlanItemStatus,
} from '@/db/models';
import { checkInStrings } from '@/features/checkin/strings';
import { addDays, formatDayLong } from '@/lib/dates';

import { MODE_BUDGET, MODE_NAME, modeForEnergy } from './modes';

// ---- Tunable rules (named, never magic numbers) ----
export const SEVERE_PAIN = 7;
export const FULL_RESERVE = 3;
export const HIGH_COST = 3;
export const BREAK_AFTER_MIN = 90;
export const REST_MIN = 20;
export const MIN_GAP_MIN = 10;
export const SHORTEN_BY_MIN = 15;
export const MIN_SHORTENABLE_MIN = 30;
export const DEFAULT_TASK_MIN = 30;
export const WINDOW_START_MIN = 9 * 60;
export const WINDOW_END_MIN = 20 * 60;
export const SHORT_SLEEP_HOURS = 5;
const SLOT_STEP_MIN = 15;
const MIN = 60_000;

export interface EngineInput {
  day: DayString;
  /** Local midnight of a day string. Injected so the engine has no timezone logic. */
  startOfDay: (day: DayString) => EpochMs;
  checkIn: CheckIn;
  /** Pain entries from the last 3 days. */
  recentPain: readonly PainEntry[];
  recentSleep?: readonly { day: DayString; hours: number | null }[];
  /**
   * Items on `day`, plus items that were moved away from it (listByDay + listMovedFrom).
   * Items previously moved or shortened by the engine are restored to their original slot first,
   * so changing the mode always plans from the originals.
   */
  items: readonly PlanItem[];
  /** Unplaced tasks. One may be added as a bonus on Good and Full days. */
  backlog: readonly PlanItem[];
  /** Where moved items go. Default: the next day. */
  moveTo?: DayString;
  /** A mode she chose. Skips the energy and pain rules. */
  modeOverride?: DayMode;
  /** Only re-plan from this time on; earlier items are left exactly as they are. */
  from?: EpochMs;
  /** Items she chose to keep (e.g. after undoing a move). They stay, like essentials. */
  pinned?: readonly string[];
}

export interface PlannedItem {
  id: string;
  title: string;
  kind: PlanItemKind;
  demand: PlanDemand;
  essential: boolean;
  status: PlanItemStatus;
  /** Cost in this plan (halved when shortened). */
  costPoints: number;
  originalCost: number;
  day: DayString | null;
  startAt: EpochMs | null;
  endAt: EpochMs | null;
  /** True for rest blocks the engine added; they are not stored items yet. */
  synthetic: boolean;
  note: string | null;
}

export interface EngineResult {
  day: DayString;
  mode: DayMode;
  /** Mode before the pain rule lowered it. */
  baseMode: DayMode;
  budget: number;
  reserve: number;
  /** budget - reserve: the most that non-essential items may use. */
  usable: number;
  used: number;
  /** True when the items that must stay (essentials, pinned) use more than `usable`; they are all still kept. */
  overBudgetByEssentials: boolean;
  /** On `day`, ordered by start time (untimed last). Includes rest blocks. */
  items: PlannedItem[];
  /** Moved away from `day`, now on `moveTo`. */
  moved: PlannedItem[];
  /** Backlog ids not used as a bonus. */
  backlogLeft: string[];
  /** Observations the engine could not resolve (e.g. two fixed appointments back to back). */
  notes: string[];
  why: string;
}

export function lowerMode(mode: DayMode): DayMode {
  return DAY_MODES[Math.max(0, DAY_MODES.indexOf(mode) - 1)]!;
}

export const shortenedCost = (cost: number): number => (cost >= 2 ? Math.ceil(cost / 2) : cost);

const isEssential = (i: PlanItem): boolean =>
  i.essential || i.kind === 'medication' || i.kind === 'meal';

// ---- Working copy ----
interface W {
  src: PlanItem;
  cost: number;
  status: PlanItemStatus;
  start: number | null; // epoch ms
  end: number | null;
  frozen: boolean;
  movedTo: boolean;
  note: string | null;
  synthetic: boolean;
}

function restoreOriginal(i: PlanItem, day: DayString): PlanItem {
  if (i.originDay !== day) return i;
  return {
    ...i,
    day,
    startAt: i.originStartAt,
    endAt: i.originEndAt,
    status: 'kept',
    originDay: null,
    originStartAt: null,
    originEndAt: null,
  };
}

/** Where an item sat originally, for deciding what is "already past" on a re-plan. */
function originalStart(i: PlanItem, day: DayString): number | null {
  return i.originDay === day ? i.originStartAt : i.startAt;
}

function priority(w: W): number {
  if (w.src.status === 'optional') return 2;
  return w.src.kind === 'event' ? 0 : 1;
}

function byPlan(a: W, b: W): number {
  return (
    priority(a) - priority(b) ||
    (a.start ?? Infinity) - (b.start ?? Infinity) ||
    a.src.id.localeCompare(b.src.id)
  );
}

function byTime(a: W, b: W): number {
  return (a.start ?? Infinity) - (b.start ?? Infinity) || a.src.id.localeCompare(b.src.id);
}

const minutes = (ms: number) => Math.round(ms / MIN);

export function planDay(input: EngineInput): EngineResult {
  const { day, startOfDay, checkIn } = input;
  const pinned = new Set(input.pinned ?? []);
  /** Essentials and items she chose to keep: never shortened, moved or dropped. */
  const isFixed = (i: PlanItem) => isEssential(i) || pinned.has(i.id);
  const dayStart = startOfDay(day);
  const moveTo = input.moveTo ?? addDays(day, 1);
  const at = (min: number) => dayStart + min * MIN;

  // ---- Mode and budget ----
  const baseMode = input.modeOverride ?? modeForEnergy(checkIn.energy);
  const yesterday = addDays(day, -1);
  const yesterdayPeak = input.recentPain
    .filter((p) => p.day === yesterday)
    .reduce<number | null>((m, p) => (m === null ? p.strength : Math.max(m, p.strength)), null);
  const lowered = !input.modeOverride && yesterdayPeak !== null && yesterdayPeak >= SEVERE_PAIN;
  const mode = lowered ? lowerMode(baseMode) : baseMode;
  const budget = MODE_BUDGET[mode];
  const reserve = mode === 'full' ? FULL_RESERVE : 0;
  const usable = budget - reserve;

  // ---- Gather and normalise items ----
  const seen = new Set<string>();
  const work: W[] = [];
  for (const raw of input.items) {
    if (seen.has(raw.id)) continue;
    if (raw.day !== day && raw.originDay !== day) continue;
    seen.add(raw.id);
    const refStart = originalStart(raw, day);
    const frozen = input.from !== undefined && refStart !== null && refStart < input.from;
    if (frozen) {
      // Left exactly as persisted.
      const awayNow = raw.day !== day;
      const shortened = raw.status === 'shortened';
      work.push({
        src: raw,
        cost: shortened ? shortenedCost(raw.costPoints) : raw.costPoints,
        status: raw.status,
        start: raw.startAt,
        end: raw.endAt,
        frozen: true,
        movedTo: awayNow,
        note: null,
        synthetic: false,
      });
      continue;
    }
    const i = restoreOriginal(raw, day);
    work.push({
      src: i,
      cost: i.costPoints,
      status: i.status === 'optional' || i.status === 'moved' ? i.status : 'kept',
      start: i.startAt,
      end: i.endAt ?? (i.startAt !== null ? i.startAt + DEFAULT_TASK_MIN * MIN : null),
      frozen: false,
      movedTo: false,
      note: null,
      synthetic: false,
    });
  }

  const onDay = () => work.filter((w) => !w.movedTo);
  const fixedCost = work
    .filter((w) => !w.movedTo && (w.frozen || isFixed(w.src) || w.src.kind === 'rest'))
    .reduce((s, w) => s + w.cost, 0);
  const overBudgetByEssentials = fixedCost > usable;
  let remaining = Math.max(0, usable - fixedCost);

  // ---- Fit to budget: keep, shorten, or move. Nothing is deleted. ----
  const cands = work
    .filter((w) => !w.frozen && !isFixed(w.src) && w.src.kind !== 'rest')
    .sort(byPlan);
  const moveItem = (w: W) => {
    // A moved item goes back to its original cost and length, even if it was shortened first.
    w.movedTo = true;
    w.status = 'moved';
    w.cost = w.src.costPoints;
    const start = w.src.startAt;
    const end = w.src.endAt ?? (start !== null ? start + DEFAULT_TASK_MIN * MIN : null);
    const shift = (t: number | null) => (t === null ? null : startOfDay(moveTo) + (t - dayStart));
    w.start = shift(start);
    w.end = shift(end);
    w.note = `Moved to ${formatDayLong(moveTo)}`;
  };
  const shorten = (w: W) => {
    w.cost = shortenedCost(w.cost);
    w.status = 'shortened';
    if (w.start !== null && w.end !== null) {
      const before = minutes(w.end - w.start);
      const after = Math.max(MIN_GAP_MIN, Math.round(before / 2));
      w.end = w.start + after * MIN;
      w.note = `${after} minutes instead of ${before}`;
    } else {
      w.note = 'A lighter version';
    }
  };
  for (const w of cands) {
    if (w.cost <= remaining) {
      remaining -= w.cost;
      if (w.status === 'optional') w.note = 'Only if you feel up to it';
    } else if (w.src.kind === 'task' && w.cost >= 2 && shortenedCost(w.cost) <= remaining) {
      remaining -= shortenedCost(w.cost);
      shorten(w);
    } else {
      moveItem(w);
    }
  }

  // ---- Time layout for items that have no time yet ----
  const occupied = (): [number, number][] =>
    onDay()
      .filter((w) => w.start !== null && w.end !== null)
      .map((w) => [w.start!, w.end!]);
  const earliest = Math.max(at(WINDOW_START_MIN), input.from ?? -Infinity);
  const findSlot = (durMin: number, padMin = 0): number | null => {
    const pad = padMin * MIN;
    const busy = occupied()
      .map(([s, e]): [number, number] => [s - pad, e + pad])
      .sort((a, b) => a[0] - b[0]);
    let t = Math.ceil(earliest / (SLOT_STEP_MIN * MIN)) * (SLOT_STEP_MIN * MIN);
    for (let guard = 0; guard < 200; guard++) {
      if (t + durMin * MIN > at(WINDOW_END_MIN)) return null;
      const clash = busy.find(([s, e]) => t < e && t + durMin * MIN > s);
      if (!clash) return t;
      t = Math.ceil(clash[1] / (SLOT_STEP_MIN * MIN)) * (SLOT_STEP_MIN * MIN);
    }
    return null;
  };
  const untimed = onDay()
    .filter((w) => w.start === null && !w.frozen)
    .sort((a, b) => Number(isFixed(b.src)) - Number(isFixed(a.src)) || byPlan(a, b));
  for (const w of untimed) {
    const dur = w.src.kind === 'rest' ? REST_MIN : DEFAULT_TASK_MIN;
    const s = findSlot(dur);
    if (s !== null) {
      w.start = s;
      w.end = s + dur * MIN;
    }
  }

  // ---- Bonus (Good and Full days): one backlog task, only if it fits and has a slot ----
  const backlogLeft = input.backlog.map((b) => b.id);
  if (mode === 'good' || mode === 'full') {
    const left = usable - onDay().reduce((s, w) => s + w.cost, 0);
    const pick = input.backlog.find((b) => b.day === null && b.costPoints <= left);
    if (pick) {
      const dur =
        pick.startAt !== null && pick.endAt !== null
          ? Math.max(1, minutes(pick.endAt - pick.startAt))
          : DEFAULT_TASK_MIN;
      // Padded so a bonus never lands right next to a demanding item.
      const s = findSlot(dur, MIN_GAP_MIN);
      if (s !== null) {
        work.push({
          src: { ...pick, day },
          cost: pick.costPoints,
          status: 'bonus',
          start: s,
          end: s + dur * MIN,
          frozen: false,
          movedTo: false,
          note: 'A bonus, only if you feel up to it',
          synthetic: false,
        });
        backlogLeft.splice(backlogLeft.indexOf(pick.id), 1);
      }
    }
  }

  // ---- Breaks: rest after 90 minutes of demand; no two high-cost items back to back ----
  const notes: string[] = [];
  const rests: W[] = [];
  const canAdjust = (w: W) =>
    !w.frozen && !isFixed(w.src) && w.src.kind !== 'event' && w.src.kind !== 'rest';
  const canShortenTime = (w: W) =>
    canAdjust(w) &&
    w.src.kind === 'task' &&
    w.start !== null &&
    w.end !== null &&
    minutes(w.end - w.start) >= MIN_SHORTENABLE_MIN;
  const trimForBreak = (w: W) => {
    w.end = w.end! - SHORTEN_BY_MIN * MIN;
    if (w.status !== 'shortened') {
      w.cost = shortenedCost(w.cost);
      w.status = 'shortened';
    }
    w.note = `${minutes(w.end - w.start!)} minutes, with a break after`;
  };
  const addRest = (from: number, to: number) => {
    rests.push({
      src: {
        id: `rest-${rests.length + 1}`,
        day,
        calendarEventId: null,
        title: 'Rest',
        startAt: from,
        endAt: to,
        costPoints: 0,
        kind: 'rest',
        demand: 'rest',
        essential: true,
        status: 'kept',
        originDay: null,
        originStartAt: null,
        originEndAt: null,
      },
      cost: 0,
      status: 'kept',
      start: from,
      end: to,
      frozen: false,
      movedTo: false,
      note: `A short break after ${BREAK_AFTER_MIN} minutes of activity`,
      synthetic: true,
    });
  };

  const timeline = () =>
    onDay()
      .filter((w) => w.start !== null && w.end !== null)
      .sort(byTime);
  let demand = 0;
  let prev: W | null = null;
  for (let guard = 0; guard < 1000; guard++) {
    const list = timeline().filter((w) => w.src.kind !== 'rest');
    // Continue after the last handled item.
    const idx: number = prev ? list.indexOf(prev) + 1 : 0;
    const w: W | undefined = list[idx];
    if (!w) break;
    const gapBefore = prev ? minutes(w.start! - prev.end!) : Infinity;
    if (gapBefore >= REST_MIN) demand = 0;

    // Two high-cost items back to back?
    if (prev && w.cost >= HIGH_COST && prev.cost >= HIGH_COST && gapBefore < MIN_GAP_MIN) {
      if (canShortenTime(prev)) {
        trimForBreak(prev);
        addRest(prev.end!, Math.min(w.start!, prev.end! + REST_MIN * MIN));
        demand = 0;
      } else if (canAdjust(w)) {
        moveItem(w);
        continue; // w left the day; look at the next item after prev
      } else {
        notes.push(
          `“${prev.src.title}” and “${w.src.title}” are both demanding and fixed, so they stay back to back.`,
        );
      }
    }

    const dur = minutes(w.end! - w.start!);
    if (w.cost > 0 || w.src.kind === 'event') demand += dur;
    prev = w;

    if (demand >= BREAK_AFTER_MIN) {
      const next = list[idx + 1];
      let gap = next ? minutes(next.start! - w.end!) : REST_MIN;
      if (gap < MIN_GAP_MIN && canShortenTime(w)) {
        trimForBreak(w);
        gap = next ? minutes(next.start! - w.end!) : REST_MIN;
      }
      if (gap >= MIN_GAP_MIN) {
        addRest(w.end!, w.end! + Math.min(REST_MIN, gap) * MIN);
        demand = 0;
      } // else: carry the demand forward; the next item tries again.
    }
  }
  work.push(...rests);

  // ---- Result ----
  const toPlanned = (w: W): PlannedItem => ({
    id: w.src.id,
    title: w.src.title,
    kind: w.src.kind,
    demand: w.src.demand,
    essential: isEssential(w.src),
    status: w.status,
    costPoints: w.cost,
    originalCost: w.src.costPoints,
    day: w.movedTo ? (w.frozen ? w.src.day : moveTo) : day,
    startAt: w.start,
    endAt: w.end,
    synthetic: w.synthetic,
    note: w.note,
  });
  const items = work
    .filter((w) => !w.movedTo)
    .sort(byTime)
    .map(toPlanned);
  const moved = work
    .filter((w) => w.movedTo)
    .sort(byTime)
    .map(toPlanned);
  const used = items.reduce((s, i) => s + i.costPoints, 0);

  return {
    day,
    mode,
    baseMode,
    budget,
    reserve,
    usable,
    used,
    overBudgetByEssentials,
    items,
    moved,
    backlogLeft,
    notes,
    why: buildWhy({
      input,
      mode,
      baseMode,
      lowered,
      yesterdayPeak,
      reserve,
      usable,
      overBudgetByEssentials,
      fixedCost,
      shortenedCount: items.filter((i) => i.status === 'shortened').length,
      moved,
      moveTo,
      bonus: items.some((i) => i.status === 'bonus'),
      breaks: rests.length,
    }),
  };
}

function buildWhy(a: {
  input: EngineInput;
  mode: DayMode;
  baseMode: DayMode;
  lowered: boolean;
  yesterdayPeak: number | null;
  reserve: number;
  usable: number;
  overBudgetByEssentials: boolean;
  fixedCost: number;
  shortenedCount: number;
  moved: PlannedItem[];
  moveTo: DayString;
  bonus: boolean;
  breaks: number;
}): string {
  const out: string[] = [];
  const { checkIn } = a.input;
  if (a.input.modeOverride) {
    out.push(`You chose a ${MODE_NAME[a.mode].toLowerCase()}.`);
  } else {
    const label = checkInStrings.rows.energy.labels[checkIn.energy - 1]!.toLowerCase();
    out.push(
      `You said your energy is ${label}, which points to a ${MODE_NAME[a.baseMode].toLowerCase()}.`,
    );
    if (a.lowered) {
      out.push(
        `We noticed pain reached ${a.yesterdayPeak}/10 yesterday, so today starts one step lighter as a ${MODE_NAME[a.mode].toLowerCase()}.`,
      );
    }
  }
  const sleep =
    checkIn.sleepHours ??
    [...(a.input.recentSleep ?? [])].reverse().find((s) => s.hours !== null)?.hours ??
    null;
  if (sleep !== null && sleep < SHORT_SLEEP_HOURS) {
    out.push(`We noticed sleep was short (${sleep} hours).`);
  }
  if (a.overBudgetByEssentials) {
    out.push(
      `The items that stay (essentials and ones you chose to keep) use ${a.fixedCost} of ${a.usable} points, so everything else moves.`,
    );
  }
  const changes: string[] = [];
  if (a.shortenedCount > 0) changes.push(`${a.shortenedCount} made shorter`);
  if (a.moved.length > 0) changes.push(`${a.moved.length} moved to ${formatDayLong(a.moveTo)}`);
  if (changes.length > 0) {
    out.push(`${changes.join(' and ')}. Nothing is deleted, and you can undo any move.`);
  } else {
    out.push('Your plan stays as written.');
  }
  if (a.breaks > 0)
    out.push(
      `We added ${a.breaks === 1 ? 'a rest' : `${a.breaks} rests`} so activity never runs on for long.`,
    );
  if (a.bonus) out.push('One bonus is added, only if you feel up to it.');
  if (a.reserve > 0) out.push(`${a.reserve} points stay in reserve so tomorrow is safe.`);
  return out.join(' ');
}
