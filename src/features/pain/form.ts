import type {
  BodyRegion,
  DurationKind,
  EpochMs,
  PainEntry,
  PainTrigger,
  PainType,
  Scale5,
} from '@/db/models';
import type { PainEntryInput } from '@/db';
import { formatClock } from '@/lib/dates';
import { painLabel } from '@/ui/PainStrength';

import { painStrings as t } from './strings';

/** What the form holds while she fills it in. Only region + strength are needed to save. */
export interface PainFormState {
  occurredAt: EpochMs;
  regions: BodyRegion[];
  /** null until she sets it, so we never record a strength she did not give. */
  strength: number | null;
  types: PainType[];
  durationKind: DurationKind | null;
  ongoing: boolean;
  triggers: PainTrigger[];
  mindState: Scale5 | null;
  note: string;
  /** Optional strength for one place; places not listed use the overall strength. */
  regionStrength: Partial<Record<BodyRegion, number>>;
}

export function emptyForm(now: EpochMs): PainFormState {
  return {
    occurredAt: now,
    regions: [],
    strength: null,
    types: [],
    durationKind: null,
    ongoing: false,
    triggers: [],
    mindState: null,
    note: '',
    regionStrength: {},
  };
}

export type MissingField = 'region' | 'strength';

/** What is still needed before saving. Empty means ready. */
export function missingFields(f: PainFormState): MissingField[] {
  const out: MissingField[] = [];
  if (f.regions.length === 0) out.push('region');
  if (f.strength === null) out.push('strength');
  return out;
}

/** Kind sentence for what is missing, or null when ready. */
export function missingMessage(f: PainFormState): string | null {
  const m = missingFields(f);
  if (m.length === 0) return null;
  if (m.length === 2) return t.needBoth;
  return m[0] === 'region' ? t.needRegion : t.needStrength;
}

/** Throws only if called before the form is ready; callers check `missingFields` first. */
export function toInput(f: PainFormState): PainEntryInput {
  if (f.strength === null || f.regions.length === 0) {
    throw new Error('Form is not ready to save');
  }
  const note = f.note.trim();
  return {
    occurredAt: f.occurredAt,
    strength: f.strength,
    regions: f.regions.map((region) => ({ region, strength: f.regionStrength[region] ?? null })),
    types: f.types,
    triggers: f.triggers,
    durationKind: f.durationKind,
    ongoing: f.ongoing,
    mindState: f.mindState,
    note: note === '' ? null : note,
  };
}

/** "Same as last time": copies what happened, not when or the free-text note. */
export function fromEntry(e: PainEntry, now: EpochMs): PainFormState {
  return {
    occurredAt: now,
    regions: e.regions.map((r) => r.region),
    strength: e.strength,
    types: [...e.types],
    durationKind: e.durationKind,
    ongoing: e.ongoing,
    triggers: [...e.triggers],
    mindState: e.mindState,
    note: '',
    regionStrength: regionStrengthMap(e),
  };
}

function regionStrengthMap(e: PainEntry): Partial<Record<BodyRegion, number>> {
  const out: Partial<Record<BodyRegion, number>> = {};
  for (const r of e.regions) if (r.strength !== null) out[r.region] = r.strength;
  return out;
}

/** Editing an entry: keeps its time and note too. */
export function fromEntryForEdit(e: PainEntry): PainFormState {
  return { ...fromEntry(e, e.occurredAt), note: e.note ?? '' };
}

/** Sets or clears (null) one place's own strength. */
export function withRegionStrength(
  f: PainFormState,
  region: BodyRegion,
  value: number | null,
): PainFormState {
  const next = { ...f.regionStrength };
  if (value === null) delete next[region];
  else next[region] = value;
  return { ...f, regionStrength: next };
}

export function toggleIn<T>(list: readonly T[], item: T, on: boolean): T[] {
  const without = list.filter((x) => x !== item);
  return on ? [...without, item] : without;
}

export function regionLabel(r: BodyRegion): string {
  return t.regions[r];
}

/** One line for the "Same as last time" button. */
export function describeEntry(e: PainEntry): string {
  const where = e.regions.map((r) => regionLabel(r.region)).join(', ');
  return `${where}, ${e.strength} of 10 (${painLabel(e.strength)})`;
}

const MIN = 60_000;
const HOUR = 60 * MIN;

export interface WhenOption {
  key: string;
  label: string;
  at: EpochMs;
}

/** A few simple choices instead of a clock picker, so it is quick to change on a bad day. */
export function whenOptions(now: EpochMs): WhenOption[] {
  const last = new Date(now);
  last.setDate(last.getDate() - 1);
  last.setHours(21, 0, 0, 0);
  return [
    { key: 'now', label: t.when.now, at: now },
    { key: '30m', label: t.when.thirtyMin, at: now - 30 * MIN },
    { key: '1h', label: t.when.oneHour, at: now - HOUR },
    { key: '3h', label: t.when.threeHours, at: now - 3 * HOUR },
    { key: 'last-night', label: t.when.lastNight, at: last.getTime() },
  ];
}

export { formatClock };
