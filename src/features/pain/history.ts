/**
 * Pure rules for the pain diary: grouping, the week strip, filters and per-area trends.
 * Observations only ("logged 4 times, average 6"), never causes. Days with no entries are
 * "nothing logged", never "no pain".
 */
import type { BodyRegion, DayString, PainEntry, PainType } from '@/db/models';
import { addDays } from '@/lib/dates';

export type Band = 'mild' | 'moderate' | 'severe';

/** Same cut-offs as `painLabel`: 0-3 mild, 4-6 moderate, 7-10 severe. */
export function bandOf(strength: number): Band {
  if (strength <= 3) return 'mild';
  if (strength <= 6) return 'moderate';
  return 'severe';
}

/** The strength for one place in one entry: its own value, else the entry's. */
export function regionStrengthOf(entry: PainEntry, region: BodyRegion): number | null {
  const r = entry.regions.find((x) => x.region === region);
  if (!r) return null;
  return r.strength ?? entry.strength;
}

export interface DayGroup {
  day: DayString;
  /** Newest first. */
  entries: PainEntry[];
  worst: number;
}

/** Newest day first; newest entry first within a day. */
export function groupByDay(entries: readonly PainEntry[]): DayGroup[] {
  const map = new Map<DayString, PainEntry[]>();
  for (const e of entries) map.set(e.day, [...(map.get(e.day) ?? []), e]);
  return [...map.entries()]
    .sort(([a], [b]) => (a < b ? 1 : a > b ? -1 : 0))
    .map(([day, list]) => {
      const sorted = [...list].sort((a, b) => b.occurredAt - a.occurredAt);
      return { day, entries: sorted, worst: Math.max(...sorted.map((e) => e.strength)) };
    });
}

export interface StripDay {
  day: DayString;
  count: number;
  /** null = nothing logged that day (not the same as no pain). */
  worst: number | null;
}

/** The last `n` days ending today, oldest first. */
export function weekStrip(entries: readonly PainEntry[], today: DayString, n = 7): StripDay[] {
  const out: StripDay[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const day = addDays(today, -i);
    const mine = entries.filter((e) => e.day === day);
    out.push({
      day,
      count: mine.length,
      worst: mine.length ? Math.max(...mine.map((e) => e.strength)) : null,
    });
  }
  return out;
}

export interface Filters {
  region: BodyRegion | null;
  type: PainType | null;
  band: Band | null;
}
export const NO_FILTERS: Filters = { region: null, type: null, band: null };

export function hasFilters(f: Filters): boolean {
  return f.region !== null || f.type !== null || f.band !== null;
}

export function filterEntries(entries: readonly PainEntry[], f: Filters): PainEntry[] {
  return entries.filter((e) => {
    if (f.region && !e.regions.some((r) => r.region === f.region)) return false;
    if (f.type && !e.types.includes(f.type)) return false;
    if (f.band) {
      const s = f.region ? (regionStrengthOf(e, f.region) ?? e.strength) : e.strength;
      if (bandOf(s) !== f.band) return false;
    }
    return true;
  });
}

/** Regions and types that appear in the data, so filters only offer real choices. */
export function filterChoices(entries: readonly PainEntry[]): {
  regions: BodyRegion[];
  types: PainType[];
} {
  const regions = new Set<BodyRegion>();
  const types = new Set<PainType>();
  for (const e of entries) {
    for (const r of e.regions) regions.add(r.region);
    for (const t of e.types) types.add(t);
  }
  return { regions: [...regions].sort(), types: [...types].sort() };
}

export type Direction = 'higher' | 'lower' | 'similar' | 'new';

export interface AreaTrend {
  region: BodyRegion;
  count: number;
  days: number;
  average: number;
  worst: number;
  lastDay: DayString;
  /** Compared with the same number of days just before; 'new' = nothing logged there before. */
  direction: Direction;
  /** Average in the earlier period (null when 'new'). */
  before: number | null;
}

/** A change smaller than this (on the 0-10 scale) is called "similar". */
export const SIMILAR_WITHIN = 1;

const round1 = (n: number) => Math.round(n * 10) / 10;

function perRegion(entries: readonly PainEntry[]) {
  const m = new Map<BodyRegion, { values: number[]; days: Set<DayString>; last: DayString }>();
  for (const e of entries) {
    for (const r of e.regions) {
      const cur = m.get(r.region) ?? { values: [], days: new Set(), last: e.day };
      cur.values.push(r.strength ?? e.strength);
      cur.days.add(e.day);
      if (e.day > cur.last) cur.last = e.day;
      m.set(r.region, cur);
    }
  }
  return m;
}

const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/**
 * Per-area summary for the last `rangeDays` days, compared with the `rangeDays` before.
 * Most logged first, then the higher average.
 */
export function areaTrends(
  entries: readonly PainEntry[],
  today: DayString,
  rangeDays: number,
): AreaTrend[] {
  const from = addDays(today, -(rangeDays - 1));
  const prevFrom = addDays(from, -rangeDays);
  const now = perRegion(entries.filter((e) => e.day >= from && e.day <= today));
  const before = perRegion(entries.filter((e) => e.day >= prevFrom && e.day < from));
  const out: AreaTrend[] = [];
  for (const [region, v] of now) {
    const a = avg(v.values);
    const b = before.get(region);
    const prev = b ? avg(b.values) : null;
    let direction: Direction = 'new';
    if (prev !== null) {
      direction = Math.abs(a - prev) < SIMILAR_WITHIN ? 'similar' : a > prev ? 'higher' : 'lower';
    }
    out.push({
      region,
      count: v.values.length,
      days: v.days.size,
      average: round1(a),
      worst: Math.max(...v.values),
      lastDay: v.last,
      direction,
      before: prev === null ? null : round1(prev),
    });
  }
  return out.sort(
    (x, y) => y.count - x.count || y.average - x.average || x.region.localeCompare(y.region),
  );
}

/** How many days in the range had at least one entry, and the total count. */
export function rangeTotals(entries: readonly PainEntry[]): { entries: number; days: number } {
  return { entries: entries.length, days: new Set(entries.map((e) => e.day)).size };
}
