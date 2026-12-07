/**
 * Calendar sync rules. Imports titles and times only, and mirrors moved events into the separate
 * "Lumen" calendar. Her own events are never edited or deleted.
 */
import type { Repositories } from '@/db';
import type { DayString, PlanItem } from '@/db/models';
import { addDays, localStartOfDay } from '@/lib/dates';
import type { CalendarPort } from '@/lib/calendar/port';

import type { PlannedItem } from './engine';

export type CalendarChoice = 'allowed' | 'declined' | null;
export type CalendarState = 'off' | 'on' | 'revoked' | 'error';

const CHOICE_KEY = 'calendar.choice';
const copyKey = (itemId: string) => `calendar.copy.${itemId}`;

const MIN = 60_000;
const POINT_EVERY_MIN = 30;
const MAX_EVENT_COST = 4;
const MAX_TITLE = 120;

export async function getChoice(repos: Repositories): Promise<CalendarChoice> {
  const v = await repos.settings.get(CHOICE_KEY);
  return v === 'allowed' || v === 'declined' ? v : null;
}

export async function setChoice(
  repos: Repositories,
  c: Exclude<CalendarChoice, null>,
): Promise<void> {
  await repos.settings.set(CHOICE_KEY, c);
}

/** One energy point per 30 minutes, at least 1 and at most 4. */
export function eventCost(startAt: number, endAt: number): number {
  const minutes = Math.max(0, (endAt - startAt) / MIN);
  return Math.min(MAX_EVENT_COST, Math.max(1, Math.ceil(minutes / POINT_EVERY_MIN)));
}

/** Brings today's timed events in as plan items. Skips all-day events and ones already imported. */
export async function importDay(
  repos: Repositories,
  port: CalendarPort,
  day: DayString,
): Promise<number> {
  const events = await port.listEvents(localStartOfDay(day), localStartOfDay(addDays(day, 1)));
  const known = new Set(
    [...(await repos.planItems.listByDay(day)), ...(await repos.planItems.listMovedFrom(day))]
      .map((i) => i.calendarEventId)
      .filter((x): x is string => x !== null),
  );
  let added = 0;
  for (const e of events) {
    if (e.allDay || e.endAt <= e.startAt || known.has(e.id)) continue;
    await repos.planItems.create({
      title: e.title.trim().slice(0, MAX_TITLE) || 'Calendar event',
      kind: 'event',
      day,
      calendarEventId: e.id,
      startAt: e.startAt,
      endAt: e.endAt,
      costPoints: eventCost(e.startAt, e.endAt),
    });
    known.add(e.id);
    added += 1;
  }
  return added;
}

interface Copy {
  eventId: string;
  startAt: number | null;
  endAt: number | null;
}

async function readCopy(repos: Repositories, id: string): Promise<Copy | null> {
  const raw = await repos.settings.get(copyKey(id));
  if (!raw) return null;
  try {
    const c = JSON.parse(raw) as Copy;
    return typeof c.eventId === 'string' ? c : null;
  } catch {
    return null;
  }
}

/**
 * Moved events get a copy in the Lumen calendar at their new time; items that are back on today
 * lose their copy. Only events Lumen created are ever changed.
 */
export async function mirrorMoves(
  repos: Repositories,
  port: CalendarPort,
  stored: readonly PlanItem[],
  moved: readonly PlannedItem[],
  onDay: readonly PlannedItem[],
): Promise<void> {
  const byId = new Map(stored.map((i) => [i.id, i]));
  for (const m of moved) {
    const src = byId.get(m.id);
    if (!src || src.calendarEventId === null || m.startAt === null || m.endAt === null) continue;
    const have = await readCopy(repos, m.id);
    if (have) {
      if (have.startAt !== m.startAt || have.endAt !== m.endAt) {
        await port.updateLumenEvent(have.eventId, { startAt: m.startAt, endAt: m.endAt });
        await repos.settings.set(
          copyKey(m.id),
          JSON.stringify({ ...have, startAt: m.startAt, endAt: m.endAt }),
        );
      }
      continue;
    }
    const cal = await port.ensureLumenCalendar();
    const eventId = await port.createLumenEvent(cal, {
      title: m.title,
      startAt: m.startAt,
      endAt: m.endAt,
    });
    await repos.settings.set(
      copyKey(m.id),
      JSON.stringify({ eventId, startAt: m.startAt, endAt: m.endAt }),
    );
  }
  for (const p of onDay) {
    const src = byId.get(p.id);
    if (!src || src.calendarEventId === null) continue;
    const have = await readCopy(repos, p.id);
    if (!have) continue;
    await port.deleteLumenEvent(have.eventId);
    await repos.settings.remove(copyKey(p.id));
  }
}
