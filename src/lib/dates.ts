import type { DayString, EpochMs } from '@/db/models';

const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** The user's local calendar day for an instant. */
export function localDay(ms: EpochMs): DayString {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function isDayString(value: unknown): value is DayString {
  if (typeof value !== 'string' || !DAY_RE.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number) as [number, number, number];
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/** Calendar arithmetic on day strings (no timezone or DST involved). */
export function addDays(day: DayString, delta: number): DayString {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  const date = new Date(Date.UTC(y, m - 1, d + delta));
  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

/** Inclusive range covering the last `n` days ending on `today`. */
export function lastDaysRange(today: DayString, n: number): { from: DayString; to: DayString } {
  return { from: addDays(today, -(n - 1)), to: today };
}
