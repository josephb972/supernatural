import type { Repositories } from '@/db';
import type { CheckIn, DayString, EpochMs, PlanItem } from '@/db/models';
import { addDays, localStartOfDay } from '@/lib/dates';

import type { CalendarPort } from '@/lib/calendar/port';

import { applyResult } from './apply';
import { getChoice, importDay, mirrorMoves, type CalendarState } from './calendarSync';
import { planDay, type EngineResult } from './engine';
import { loadChoices, saveChoices, type PlanChoices } from './state';

export type BuiltPlan =
  | { kind: 'no-checkin' }
  | {
      kind: 'plan';
      checkIn: CheckIn;
      result: EngineResult;
      choices: PlanChoices;
      calendar: CalendarState;
    };

const RECENT_DAYS = 3;

/**
 * Loads everything the engine needs, runs it, stores the outcome and saves the day plan.
 * `patch` changes her choices first (mode, lighten from, pinned items).
 */
export async function buildPlan(
  repos: Repositories,
  day: DayString,
  patch?: (current: PlanChoices) => PlanChoices,
  calendarPort?: CalendarPort | null,
): Promise<BuiltPlan> {
  const checkIn = await repos.checkIns.get(day);
  if (!checkIn) return { kind: 'no-checkin' };

  let choices = await loadChoices(repos, day);
  if (patch) {
    choices = patch(choices);
    await saveChoices(repos, day, choices);
  }

  // The calendar is optional: if anything about it fails, the plan is still built.
  let calendar: CalendarState = 'off';
  const useCalendar = calendarPort && (await getChoice(repos)) === 'allowed';
  if (calendarPort && useCalendar) {
    try {
      if ((await calendarPort.access()) === 'granted') {
        await importDay(repos, calendarPort, day);
        calendar = 'on';
      } else {
        calendar = 'revoked';
      }
    } catch {
      calendar = 'error';
    }
  }

  const recentFrom = addDays(day, -RECENT_DAYS);
  const [onDay, movedAway, backlog, recentPain, recentCheckIns] = await Promise.all([
    repos.planItems.listByDay(day),
    repos.planItems.listMovedFrom(day),
    repos.planItems.listBacklog(),
    repos.painEntries.listBetween(recentFrom, day),
    repos.checkIns.range(recentFrom, addDays(day, -1)),
  ]);
  const stored: PlanItem[] = [
    ...onDay,
    ...movedAway.filter((m) => !onDay.some((o) => o.id === m.id)),
  ];

  const result = planDay({
    day,
    startOfDay: localStartOfDay,
    checkIn,
    recentPain,
    recentSleep: recentCheckIns.map((c) => ({ day: c.day, hours: c.sleepHours })),
    items: stored,
    backlog,
    modeOverride: choices.override ?? undefined,
    from: choices.from ?? undefined,
    pinned: choices.pinned,
  });

  await applyResult(repos, day, result, stored);
  if (calendarPort && calendar === 'on') {
    try {
      await mirrorMoves(repos, calendarPort, stored, result.moved, result.items);
    } catch {
      calendar = 'error';
    }
  }
  await repos.dayPlans.save({
    day,
    mode: result.mode,
    budget: result.budget,
    reasoning: result.why,
  });
  return { kind: 'plan', checkIn, result, choices, calendar };
}

export const withMode =
  (mode: PlanChoices['override']) =>
  (c: PlanChoices): PlanChoices => ({ ...c, override: mode, from: null });

export const withLightenFrom =
  (mode: NonNullable<PlanChoices['override']>, from: EpochMs) =>
  (c: PlanChoices): PlanChoices => ({ ...c, override: mode, from });

export const withPinned =
  (id: string) =>
  (c: PlanChoices): PlanChoices => ({
    ...c,
    pinned: c.pinned.includes(id) ? c.pinned : [...c.pinned, id],
  });
