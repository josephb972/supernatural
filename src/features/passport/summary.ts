/**
 * The one-page summary as plain data. Pure: the same data always gives the same summary, so what
 * she previews is exactly what is printed. Observations only; nothing here is medical advice.
 */
import type {
  Allergy,
  BodyRegion,
  Clinician,
  Condition,
  DailyAggregate,
  DayPlan,
  DayString,
  EmergencyContact,
  Medication,
  PainEntry,
  PainTrigger,
  Profile,
} from '@/db/models';
import { outlineRegion } from '@/db/models';
import { painStrings } from '@/features/pain/strings';
import { computeInsights } from '@/features/insights/rules';
import { buildSeries, type Point } from '@/features/insights/series';

/** Keeps the summary to one page. Anything beyond is counted, never silently dropped. */
export const LIMITS = {
  conditions: 6,
  medications: 8,
  allergies: 6,
  clinicians: 4,
  questions: 5,
  patterns: 3,
  regions: 5,
} as const;

export const SUMMARY_DAYS = 30;

export interface SummaryData {
  today: DayString;
  profile: Profile;
  conditions: readonly Condition[];
  medications: readonly Medication[];
  allergies: readonly Allergy[];
  clinicians: readonly Clinician[];
  emergencyContacts: readonly EmergencyContact[];
  /** Pain entries from the last 30 days. */
  pain: readonly PainEntry[];
  aggregates: readonly DailyAggregate[];
  plans: readonly DayPlan[];
  questions: readonly string[];
}

export interface Capped<T> {
  shown: T[];
  /** How many more exist but did not fit. */
  more: number;
}

export interface RegionCount {
  region: BodyRegion;
  label: string;
  count: number;
  max: number;
}

export interface Summary {
  today: DayString;
  name: string;
  dateOfBirth: DayString | null;
  emergency: EmergencyContact | null;
  conditions: Capped<Condition>;
  medications: Capped<Medication>;
  allergies: Capped<Allergy>;
  clinicians: Capped<Clinician>;
  questions: Capped<string>;
  pain: {
    entries: number;
    days: number;
    highest: number | null;
    regions: RegionCount[];
    mostAffected: RegionCount[];
    /** Counts on the broad regions only, for the simple outline in the PDF (finer ones fold in). */
    outline: RegionCount[];
  };
  series: Point[];
  patterns: string[];
}

function cap<T>(xs: readonly T[], n: number): Capped<T> {
  return { shown: xs.slice(0, n), more: Math.max(0, xs.length - n) };
}

function tally<T extends string>(xs: readonly T[]): [T, number][] {
  const m = new Map<T, number>();
  for (const x of xs) m.set(x, (m.get(x) ?? 0) + 1);
  return [...m].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

export function buildSummary(d: SummaryData): Summary {
  const byRegion = new Map<BodyRegion, { count: number; max: number }>();
  for (const e of d.pain) {
    for (const r of e.regions) {
      const cur = byRegion.get(r.region) ?? { count: 0, max: 0 };
      byRegion.set(r.region, {
        count: cur.count + 1,
        max: Math.max(cur.max, r.strength ?? e.strength),
      });
    }
  }
  const regions: RegionCount[] = [...byRegion]
    .map(([region, v]) => ({ region, label: painStrings.regions[region], ...v }))
    .sort((a, b) => b.count - a.count || b.max - a.max || a.region.localeCompare(b.region));
  // Each entry counts once per broad region, even if it names several finer ones inside it.
  const byOutline = new Map<BodyRegion, { count: number; max: number }>();
  for (const e of d.pain) {
    const perEntry = new Map<BodyRegion, number>();
    for (const r of e.regions) {
      const key = outlineRegion(r.region);
      perEntry.set(key, Math.max(perEntry.get(key) ?? 0, r.strength ?? e.strength));
    }
    for (const [region, max] of perEntry) {
      const cur = byOutline.get(region) ?? { count: 0, max: 0 };
      byOutline.set(region, { count: cur.count + 1, max: Math.max(cur.max, max) });
    }
  }
  const outline: RegionCount[] = [...byOutline].map(([region, v]) => ({
    region,
    label: painStrings.regions[region],
    ...v,
  }));
  const highest = d.pain.length ? Math.max(...d.pain.map((e) => e.strength)) : null;
  const painDays = new Set(d.pain.map((e) => e.day)).size;

  const patterns: string[] = computeInsights({
    aggregates: d.aggregates,
    pain: d.pain,
    plans: d.plans,
  }).map((i) => `${i.title}. ${i.body}`);
  if (d.pain.length > 0) {
    patterns.push(
      `Pain was logged on ${painDays} of the last ${SUMMARY_DAYS} days; the highest was ${highest} out of 10.`,
    );
  }
  if (regions.length > 0) {
    const top = regions.slice(0, 3).map((r) => `${r.label} (${r.count})`);
    patterns.push(`Most often affected: ${top.join(', ')}.`);
  }
  const triggers = tally<PainTrigger>(
    d.pain.flatMap((e) => e.triggers).filter((t) => t !== 'not_sure'),
  );
  if (triggers.length > 0) {
    const top = triggers
      .slice(0, 3)
      .map(([t, n]) => `${painStrings.triggerLabels[t].toLowerCase()} (${n})`);
    patterns.push(`Triggers she noted most: ${top.join(', ')}.`);
  }

  return {
    today: d.today,
    name: d.profile.fullName.trim(),
    dateOfBirth: d.profile.dateOfBirth,
    emergency: d.emergencyContacts[0] ?? null,
    conditions: cap(d.conditions, LIMITS.conditions),
    medications: cap(
      d.medications.filter((m) => m.active),
      LIMITS.medications,
    ),
    allergies: cap(d.allergies, LIMITS.allergies),
    clinicians: cap(d.clinicians, LIMITS.clinicians),
    questions: cap(d.questions.map((q) => q.trim()).filter(Boolean), LIMITS.questions),
    pain: {
      entries: d.pain.length,
      days: painDays,
      highest,
      regions,
      mostAffected: regions.slice(0, LIMITS.regions),
      outline,
    },
    series: buildSeries(d.aggregates, d.today, '30d'),
    patterns: patterns.slice(0, LIMITS.patterns),
  };
}
