import type { BodyRegion, DurationKind, EpochMs, PainEntry } from '@/db/models';
import { DURATION_KINDS } from '@/db/models';

/** One logged pain at one place, with the strength that applies to that place. */
export interface RegionEvent {
  id: string;
  occurredAt: EpochMs;
  strength: number;
  durationKind: DurationKind | null;
  ongoing: boolean;
}

export interface RegionSummary {
  region: BodyRegion;
  count: number;
  average: number;
  max: number;
  /** Most common duration; ties go to the longer one. null when none was recorded. */
  typicalDuration: DurationKind | null;
  ongoingCount: number;
  lastAt: EpochMs;
  /** Newest first. */
  events: RegionEvent[];
}

/** Longest last, so a tie in "most common" resolves to the longer duration. */
const DURATION_RANK = new Map(DURATION_KINDS.map((k, i) => [k, i] as const));

/**
 * Groups pain entries by body region. An entry with several regions counts once in each.
 * Pure and deterministic: ordered by how often it was logged, then by the worst strength.
 */
export function groupPainByRegion(entries: readonly PainEntry[]): RegionSummary[] {
  const map = new Map<BodyRegion, RegionEvent[]>();
  for (const e of entries) {
    for (const r of e.regions) {
      const list = map.get(r.region) ?? [];
      list.push({
        id: e.id,
        occurredAt: e.occurredAt,
        strength: r.strength ?? e.strength,
        durationKind: e.durationKind,
        ongoing: e.ongoing,
      });
      map.set(r.region, list);
    }
  }
  const out: RegionSummary[] = [];
  for (const [region, events] of map) {
    events.sort((a, b) => b.occurredAt - a.occurredAt);
    const total = events.reduce((s, e) => s + e.strength, 0);
    out.push({
      region,
      count: events.length,
      average: Math.round((total / events.length) * 10) / 10,
      max: Math.max(...events.map((e) => e.strength)),
      typicalDuration: typicalDuration(events),
      ongoingCount: events.filter((e) => e.ongoing).length,
      lastAt: events[0]!.occurredAt,
      events,
    });
  }
  return out.sort((a, b) => b.count - a.count || b.max - a.max || b.lastAt - a.lastAt);
}

function typicalDuration(events: readonly RegionEvent[]): DurationKind | null {
  const counts = new Map<DurationKind, number>();
  for (const e of events) {
    if (e.durationKind) counts.set(e.durationKind, (counts.get(e.durationKind) ?? 0) + 1);
  }
  let best: DurationKind | null = null;
  for (const [k, n] of counts) {
    const bn = best ? counts.get(best)! : 0;
    if (n > bn || (n === bn && best && DURATION_RANK.get(k)! > DURATION_RANK.get(best)!)) best = k;
  }
  return best;
}
