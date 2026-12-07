/**
 * Reminder rules: pure and deterministic. Gentle by design:
 *  - never more than `maxPerDay` notifications a day (default 4);
 *  - no streaks, no "missed" anything, wording is always optional and kind;
 *  - Quiet mode pauses everything; Flare mode pauses everything except medication.
 */
import type { DayString, EpochMs } from '@/db/models';
import { addDays } from '@/lib/dates';

export const DEFAULT_MAX_PER_DAY = 4;
export const MAX_PER_DAY_LIMIT = 8;
export const HORIZON_DAYS = 7;
export const SNOOZE_MINUTES = 10;
export const MAX_SNOOZES = 2;
export const MAX_TIMES_PER_MED = 6;

export type ReminderKind = 'medication' | 'morning' | 'evening';

export interface ReminderConfig {
  /** Medication id -> reminder times `HH:MM`. */
  medication: Record<string, string[]>;
  morning: { on: boolean; time: string };
  evening: { on: boolean; time: string };
  maxPerDay: number;
}

export const DEFAULT_CONFIG: ReminderConfig = {
  medication: {},
  morning: { on: false, time: '09:00' },
  evening: { on: false, time: '20:00' },
  maxPerDay: DEFAULT_MAX_PER_DAY,
};

export type Quiet = { kind: 'off' } | { kind: 'until'; until: EpochMs } | { kind: 'indefinite' };

export interface PlannedReminder {
  /** Stable id, so re-planning replaces rather than duplicates. */
  id: string;
  kind: ReminderKind;
  at: EpochMs;
  day: DayString;
  time: string;
  medicationId?: string;
}

export const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

export function parseTime(t: string): { h: number; m: number } | null {
  if (!TIME_RE.test(t)) return null;
  return { h: Number(t.slice(0, 2)), m: Number(t.slice(3)) };
}

/** Is Quiet mode on at `now`? An expired pause counts as off. */
export function quietActive(q: Quiet, now: EpochMs): boolean {
  return q.kind === 'indefinite' || (q.kind === 'until' && q.until > now);
}

export function quietFor(days: 1 | 3, now: EpochMs): Quiet {
  const d = new Date(now);
  d.setDate(d.getDate() + days);
  return { kind: 'until', until: d.getTime() };
}

export interface PlanInput {
  config: ReminderConfig;
  /** Ids of medication she is taking now. Reminders for others are ignored. */
  activeMedicationIds: ReadonlySet<string>;
  quiet: Quiet;
  flare: boolean;
  now: EpochMs;
  today: DayString;
}

export interface Plan {
  planned: PlannedReminder[];
  /** Left out only because of the daily limit, so the screen can say so. */
  dropped: PlannedReminder[];
  /** Nothing is scheduled while Quiet mode is on. */
  paused: boolean;
}

const at = (day: DayString, time: string): EpochMs => {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  const t = parseTime(time)!;
  return new Date(y, m - 1, d, t.h, t.m).getTime();
};

const PRIORITY: Record<ReminderKind, number> = { medication: 0, morning: 1, evening: 2 };

export function planReminders(i: PlanInput): Plan {
  const paused = quietActive(i.quiet, i.now);
  if (paused) return { planned: [], dropped: [], paused };
  const planned: PlannedReminder[] = [];
  const dropped: PlannedReminder[] = [];
  for (let n = 0; n < HORIZON_DAYS; n++) {
    const day = addDays(i.today, n);
    const cands: PlannedReminder[] = [];
    for (const [medId, times] of Object.entries(i.config.medication)) {
      if (!i.activeMedicationIds.has(medId)) continue;
      for (const time of times) {
        if (parseTime(time)) {
          cands.push({
            id: `lumen:med:${medId}:${day}:${time}`,
            kind: 'medication',
            at: at(day, time),
            day,
            time,
            medicationId: medId,
          });
        }
      }
    }
    if (!i.flare) {
      for (const kind of ['morning', 'evening'] as const) {
        const c = i.config[kind];
        if (c.on && parseTime(c.time)) {
          cands.push({ id: `lumen:${kind}:${day}`, kind, at: at(day, c.time), day, time: c.time });
        }
      }
    }
    const future = cands.filter((c) => c.at > i.now);
    // The limit keeps medication first, then the morning nudge, then the evening one.
    const ranked = [...future].sort(
      (a, b) => PRIORITY[a.kind] - PRIORITY[b.kind] || a.at - b.at || a.id.localeCompare(b.id),
    );
    const keep = new Set(ranked.slice(0, i.config.maxPerDay).map((c) => c.id));
    for (const c of future) (keep.has(c.id) ? planned : dropped).push(c);
  }
  planned.sort((a, b) => a.at - b.at || a.id.localeCompare(b.id));
  return { planned, dropped, paused };
}

/** Kind, optional wording. No names or health details on the lock screen. */
export const reminderText: Record<ReminderKind, { title: string; body: string }> = {
  medication: {
    title: 'A gentle reminder',
    body: 'It is about time for your medication, if you are ready.',
  },
  morning: { title: 'Good morning', body: 'A quick check-in when you feel ready. No pressure.' },
  evening: { title: 'How was today?', body: 'Only if you would like to share. Rest is fine too.' },
};
