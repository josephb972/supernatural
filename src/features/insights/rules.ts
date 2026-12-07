/**
 * "Lumen noticed" rules: deterministic, pure, observational. Every insight says what we noticed
 * in her own entries, never why, and never anything medical. Each needs at least MIN_POINTS days
 * of data and carries the days behind it so she can look at the entries herself.
 */
import type { DailyAggregate, DayMode, DayPlan, DayString, PainEntry } from '@/db/models';
import { addDays } from '@/lib/dates';

export const MIN_POINTS = 5;
export const SHORT_SLEEP_HOURS = 5;
export const HIGH_PAIN = 6;
const WINDOW_HOURS = 3;
const HEAVY_MODES: readonly DayMode[] = ['good', 'full'];

export interface Insight {
  id: 'short-sleep' | 'pain-time' | 'heavy-days';
  title: string;
  body: string;
  /** The days whose entries this is based on, oldest first. */
  days: DayString[];
  dataPoints: number;
}

export interface InsightInput {
  aggregates: readonly DailyAggregate[];
  pain: readonly PainEntry[];
  plans: readonly DayPlan[];
}

const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
const one = (n: number) => (Math.round(n * 10) / 10).toString();
const sortedUnique = (xs: string[]) => [...new Set(xs)].sort();
const pad = (n: number) => String(n).padStart(2, '0');

/** After nights under 5 hours, how often was pain 6 or higher? */
function shortSleep(aggs: readonly DailyAggregate[]): Insight | null {
  const both = aggs.filter((a) => a.sleepHours !== null && a.painMax !== null);
  if (both.length < MIN_POINTS) return null;
  const short = both.filter((a) => a.sleepHours! < SHORT_SLEEP_HOURS);
  const other = both.filter((a) => a.sleepHours! >= SHORT_SLEEP_HOURS);
  const hits = short.filter((a) => a.painMax! >= HIGH_PAIN);
  if (short.length < 2 || hits.length < 2 || hits.length / short.length < 0.6) return null;
  const otherHits = other.filter((a) => a.painMax! >= HIGH_PAIN).length;
  return {
    id: 'short-sleep',
    title: 'Short sleep, sore day',
    body:
      `After nights under ${SHORT_SLEEP_HOURS} hours, pain was ${HIGH_PAIN} or higher on ${hits.length} of ${short.length} days. ` +
      `After other nights it was ${otherHits} of ${other.length}. We only noticed this; it does not say why.`,
    days: sortedUnique(short.map((a) => a.day)),
    dataPoints: both.length,
  };
}

/** Is pain mostly logged in one part of the day? */
function painTime(pain: readonly PainEntry[]): Insight | null {
  if (pain.length < MIN_POINTS) return null;
  const hours = pain.map((p) => new Date(p.occurredAt).getHours());
  let best = { start: 0, count: 0 };
  for (let start = 0; start < 24; start++) {
    const count = hours.filter((h) => (h - start + 24) % 24 < WINDOW_HOURS).length;
    if (count > best.count) best = { start, count };
  }
  if (best.count / pain.length < 0.5) return null;
  const inWindow = pain.filter(
    (p) => (new Date(p.occurredAt).getHours() - best.start + 24) % 24 < WINDOW_HOURS,
  );
  return {
    id: 'pain-time',
    title: `Pain is often logged around ${pad((best.start + 1) % 24)}:00`,
    body:
      `${best.count} of your ${pain.length} pain entries were logged between ${pad(best.start)}:00 and ${pad((best.start + WINDOW_HOURS) % 24)}:00. ` +
      'Your plan can keep demanding things before then if you like.',
    days: sortedUnique(inWindow.map((p) => p.day)),
    dataPoints: pain.length,
  };
}

/** Is the mind score lower the day after Good or Full plans? */
function heavyDays(aggs: readonly DailyAggregate[], plans: readonly DayPlan[]): Insight | null {
  const mindOn = new Map(aggs.filter((a) => a.mind !== null).map((a) => [a.day, a.mind!]));
  const heavy: { day: DayString; next: number }[] = [];
  const light: { day: DayString; next: number }[] = [];
  for (const p of plans) {
    const next = mindOn.get(addDays(p.day, 1));
    if (next === undefined) continue;
    (HEAVY_MODES.includes(p.mode) ? heavy : light).push({ day: p.day, next });
  }
  if (heavy.length + light.length < MIN_POINTS || heavy.length < 2 || light.length < 2) return null;
  const h = avg(heavy.map((x) => x.next));
  const l = avg(light.map((x) => x.next));
  if (h > l - 0.5) return null;
  return {
    id: 'heavy-days',
    title: 'Fuller days, heavier next day',
    body:
      `On the day after Good or Full plans, your mind score averaged ${one(h)} (1 is heaviest). ` +
      `After gentler plans it averaged ${one(l)}. We noticed this in ${heavy.length + light.length} days; it does not say why.`,
    days: sortedUnique([...heavy, ...light].flatMap((x) => [x.day, addDays(x.day, 1)])),
    dataPoints: heavy.length + light.length,
  };
}

export function computeInsights(input: InsightInput): Insight[] {
  return [
    shortSleep(input.aggregates),
    painTime(input.pain),
    heavyDays(input.aggregates, input.plans),
  ].filter((x): x is Insight => x !== null);
}
