import type { DayString, PainEntry, PainEpisode } from '@/db/models';
import { daysBetween } from '@/lib/dates';

/** Days a pain has lasted, counting both the first and the last day. Same day = 1. */
export function episodeDays(ep: Pick<PainEpisode, 'startedDay' | 'endedDay'>, today: DayString) {
  const end = ep.endedDay ?? today;
  return Math.max(1, daysBetween(ep.startedDay, end) + 1);
}

/**
 * Open pains to ask about today: not marked gone, started before today, nothing logged for that
 * place yet today, and not skipped for today. Pure so it can be tested as a table.
 */
export function dueForCheck(
  open: readonly PainEpisode[],
  entriesToday: readonly PainEntry[],
  skippedIds: readonly string[],
  today: DayString,
): PainEpisode[] {
  const loggedToday = new Set(entriesToday.flatMap((e) => e.regions.map((r) => r.region)));
  return open.filter(
    (ep) =>
      ep.endedDay === null &&
      ep.startedDay < today &&
      !loggedToday.has(ep.region) &&
      !skippedIds.includes(ep.id),
  );
}
