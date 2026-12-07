import { DAY_MODES, type DayMode, type DayPlan, type DayString } from '../models';
import type { Db, Services } from '../types';
import { assertDay, assertInt, assertOneOf } from '../validate';

interface Row {
  day: string;
  mode: string;
  budget: number;
  reasoning: string;
}

export function dayPlanRepo(db: Db, s: Services) {
  return {
    async get(day: DayString): Promise<DayPlan | null> {
      const r = await db.get<Row>('SELECT * FROM day_plan WHERE day = ?', [day]);
      return r
        ? { day: r.day, mode: r.mode as DayMode, budget: r.budget, reasoning: r.reasoning }
        : null;
    },
    /** Inclusive range of days, oldest first (for Patterns). */
    async range(from: DayString, to: DayString): Promise<DayPlan[]> {
      const rows = await db.all<Row>(
        'SELECT * FROM day_plan WHERE day BETWEEN ? AND ? ORDER BY day',
        [from, to],
      );
      return rows.map((r) => ({
        day: r.day,
        mode: r.mode as DayMode,
        budget: r.budget,
        reasoning: r.reasoning,
      }));
    },
    async save(p: DayPlan): Promise<void> {
      assertDay('day', p.day);
      assertOneOf('mode', p.mode, DAY_MODES);
      assertInt('budget', p.budget, 0, 1000);
      const t = s.now();
      await db.run(
        `INSERT INTO day_plan (day, mode, budget, reasoning, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(day) DO UPDATE SET mode = excluded.mode, budget = excluded.budget,
           reasoning = excluded.reasoning, updated_at = excluded.updated_at`,
        [p.day, p.mode, p.budget, p.reasoning, t, t],
      );
    },
  };
}
