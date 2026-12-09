import type { BodyRegion, DayString, PainEntry, PainEpisode } from '@/db/models';
import { daysBetween } from '@/lib/dates';

/** One day of one pain: the strongest value logged for that place that day. */
export interface EpisodeDay {
  day: DayString;
  strength: number;
}

export interface EpisodeSummary {
  id: string;
  region: BodyRegion;
  startedDay: DayString;
  endedDay: DayString | null;
  /** Days it lasted, counting first and last day; an open one counts up to today. */
  days: number;
  peak: number;
  /** Only days with something logged, oldest first. Days without a log are never guessed. */
  daily: EpisodeDay[];
}

export interface PlaceSummary {
  region: BodyRegion;
  episodes: EpisodeSummary[]; // newest first
  open: EpisodeSummary | null;
  longestDays: number;
  /** Median length of finished episodes, null when none has finished yet. */
  usualDays: number | null;
  peak: number;
}

const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m]! : Math.round((s[m - 1]! + s[m]!) / 2);
};

/**
 * Groups pain episodes by place. Strength per day comes from the entries linked to nothing but
 * the place and day, so it works the same for old and new data. Pure and deterministic:
 * places with the most episodes first, then the highest peak.
 */
export function summarizePlaces(
  episodes: readonly PainEpisode[],
  entries: readonly PainEntry[],
  today: DayString,
): PlaceSummary[] {
  const byPlace = new Map<BodyRegion, EpisodeSummary[]>();
  for (const ep of episodes) {
    const end = ep.endedDay ?? today;
    const perDay = new Map<DayString, number>();
    for (const e of entries) {
      if (e.day < ep.startedDay || e.day > end) continue;
      for (const r of e.regions) {
        if (r.region !== ep.region) continue;
        perDay.set(e.day, Math.max(perDay.get(e.day) ?? 0, r.strength ?? e.strength));
      }
    }
    const daily = [...perDay]
      .map(([day, strength]) => ({ day, strength }))
      .sort((a, b) => (a.day < b.day ? -1 : 1));
    const summary: EpisodeSummary = {
      id: ep.id,
      region: ep.region,
      startedDay: ep.startedDay,
      endedDay: ep.endedDay,
      days: Math.max(1, daysBetween(ep.startedDay, end) + 1),
      peak: daily.length ? Math.max(...daily.map((d) => d.strength)) : 0,
      daily,
    };
    byPlace.set(ep.region, [...(byPlace.get(ep.region) ?? []), summary]);
  }
  const out: PlaceSummary[] = [];
  for (const [region, list] of byPlace) {
    const eps = [...list].sort((a, b) => (a.startedDay < b.startedDay ? 1 : -1));
    const finished = eps.filter((e) => e.endedDay !== null).map((e) => e.days);
    out.push({
      region,
      episodes: eps,
      open: eps.find((e) => e.endedDay === null) ?? null,
      longestDays: Math.max(...eps.map((e) => e.days)),
      usualDays: finished.length ? median(finished) : null,
      peak: Math.max(...eps.map((e) => e.peak)),
    });
  }
  return out.sort((a, b) => b.episodes.length - a.episodes.length || b.peak - a.peak);
}

/** First day to load entries from, so episodes that began before the range still show strengths. */
export const earliestStart = (episodes: readonly PainEpisode[], fallback: DayString): DayString =>
  episodes.reduce((m, e) => (e.startedDay < m ? e.startedDay : m), fallback);
