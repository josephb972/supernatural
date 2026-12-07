import type { DailyAggregate, DayString } from '@/db/models';
import { addDays } from '@/lib/dates';

export type Range = '7d' | '30d' | '90d';

export const RANGE_DAYS: Record<Range, number> = { '7d': 7, '30d': 30, '90d': 90 };
export const RANGE_LABEL: Record<Range, string> = {
  '7d': '7 days',
  '30d': '30 days',
  '90d': '3 months',
};

export interface Point {
  /** First day this point covers. */
  day: DayString;
  /** Short axis label. */
  label: string;
  /** Worst pain that day (or the mean of those days for a week). null = nothing logged. */
  pain: number | null;
  /** Energy 1-5. */
  energy: number | null;
  /** Mind 1-5. */
  mind: number | null;
  /** How many days feed this point (1 daily, up to 7 weekly). */
  days: number;
}

const WEEKDAY = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
const dow = (d: DayString) => {
  const [y, m, dd] = d.split('-').map(Number) as [number, number, number];
  return new Date(Date.UTC(y, m - 1, dd)).getUTCDay();
};

const mean = (xs: (number | null)[]): number | null => {
  const v = xs.filter((x): x is number => x !== null);
  return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null;
};

/**
 * One point per day for 7 and 30 days, one per week for 3 months. Days with no data stay null:
 * a gap in the chart means "not logged", never "no pain".
 */
export function buildSeries(
  aggregates: readonly DailyAggregate[],
  today: DayString,
  range: Range,
): Point[] {
  const n = RANGE_DAYS[range];
  const by = new Map(aggregates.map((a) => [a.day, a]));
  const start = addDays(today, -(n - 1));
  const daily: Point[] = Array.from({ length: n }, (_, i) => {
    const day = addDays(start, i);
    const a = by.get(day);
    return {
      day,
      label: range === '7d' ? WEEKDAY[dow(day)]! : String(Number(day.slice(8))),
      pain: a?.painMax ?? null,
      energy: a?.energy ?? null,
      mind: a?.mind ?? null,
      days: 1,
    };
  });
  if (range !== '90d') return daily;
  const weeks: Point[] = [];
  // Weeks end today and run backwards; the oldest week may be shorter.
  for (let end = daily.length; end > 0; end -= 7) {
    const chunk = daily.slice(Math.max(0, end - 7), end);
    weeks.unshift({
      day: chunk[0]!.day,
      label: chunk[0]!.day.slice(5).replace('-', '/'),
      pain: mean(chunk.map((c) => c.pain)),
      energy: mean(chunk.map((c) => c.energy)),
      mind: mean(chunk.map((c) => c.mind)),
      days: chunk.length,
    });
  }
  return weeks;
}

/** A plain-language summary of the chart for screen readers and the list view. */
export function describeSeries(points: readonly Point[], range: Range): string {
  const pain = points.filter((p) => p.pain !== null);
  const energy = points.filter((p) => p.energy !== null);
  if (pain.length === 0 && energy.length === 0) return 'Nothing logged in this time yet.';
  const unit = range === '90d' ? 'weeks' : 'days';
  const parts: string[] = [];
  if (pain.length) {
    const top = pain.reduce((a, b) => (b.pain! > a.pain! ? b : a));
    const m = mean(pain.map((p) => p.pain));
    parts.push(
      `Pain: logged on ${pain.length} ${unit}, highest ${top.pain} on ${top.day}, average ${m}.`,
    );
  }
  if (energy.length) {
    parts.push(
      `Energy: logged on ${energy.length} ${unit}, average ${mean(energy.map((p) => p.energy))} out of 5.`,
    );
  }
  return parts.join(' ');
}
