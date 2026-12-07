import { lastDaysRange } from '@/lib/dates';

import type { DailyAggregate, DayString } from './models';
import type { Db } from './types';

interface Row {
  day: string;
  pain_count: number | null;
  pain_max: number | null;
  pain_avg: number | null;
  energy: number | null;
  body: number | null;
  mind: number | null;
  sleep_hours: number | null;
}

/**
 * One row per day that has any pain entry or check-in, oldest first, for the Patterns charts
 * (pain vs energy vs sleep vs mood). Days with no data are omitted, not zero-filled: the chart
 * decides how to show a gap, and "no data" must never read as "no pain".
 */
export function aggregateQueries(db: Db) {
  async function dailyAggregates(from: DayString, to: DayString): Promise<DailyAggregate[]> {
    const rows = await db.all<Row>(
      `WITH days AS (
         SELECT day FROM pain_entry WHERE day BETWEEN ?1 AND ?2
         UNION
         SELECT day FROM check_in WHERE day BETWEEN ?1 AND ?2
       )
       SELECT d.day AS day,
              p.n AS pain_count, p.mx AS pain_max, p.av AS pain_avg,
              c.energy AS energy, c.body AS body, c.mind AS mind, c.sleep_hours AS sleep_hours
       FROM days d
       LEFT JOIN (SELECT day, COUNT(*) AS n, MAX(strength) AS mx, AVG(strength) AS av
                  FROM pain_entry GROUP BY day) p ON p.day = d.day
       LEFT JOIN check_in c ON c.day = d.day
       ORDER BY d.day`,
      [from, to],
    );
    return rows.map((r) => ({
      day: r.day,
      painCount: r.pain_count ?? 0,
      painMax: r.pain_max,
      painAvg: r.pain_avg === null ? null : Math.round(r.pain_avg * 10) / 10,
      energy: r.energy,
      body: r.body,
      mind: r.mind,
      sleepHours: r.sleep_hours,
    }));
  }

  return {
    dailyAggregates,
    /** Last 7 or 30 (any N) days ending on `today`, inclusive. */
    lastDays(today: DayString, n: number): Promise<DailyAggregate[]> {
      const { from, to } = lastDaysRange(today, n);
      return dailyAggregates(from, to);
    },
  };
}
