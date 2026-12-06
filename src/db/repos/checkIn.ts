import type { CheckIn, DayString, Scale5 } from '../models';
import type { Db, Services } from '../types';
import { assertDay, assertInt } from '../validate';
import { ValidationError } from '../types';

interface Row {
  day: string;
  energy: number;
  body: number;
  mind: number;
  sleep_hours: number | null;
  notes: string | null;
}

const toModel = (r: Row): CheckIn => ({
  day: r.day,
  energy: r.energy as Scale5,
  body: r.body as Scale5,
  mind: r.mind as Scale5,
  sleepHours: r.sleep_hours,
  notes: r.notes,
});

export function checkInRepo(db: Db, s: Services) {
  return {
    async get(day: DayString): Promise<CheckIn | null> {
      const r = await db.get<Row>('SELECT * FROM check_in WHERE day = ?', [day]);
      return r ? toModel(r) : null;
    },
    /** One check-in per day: saving again edits it. */
    async save(c: CheckIn): Promise<void> {
      assertDay('day', c.day);
      assertInt('energy', c.energy, 1, 5);
      assertInt('body', c.body, 1, 5);
      assertInt('mind', c.mind, 1, 5);
      if (c.sleepHours !== null && !(c.sleepHours >= 0 && c.sleepHours <= 24)) {
        throw new ValidationError('sleepHours must be between 0 and 24');
      }
      const t = s.now();
      await db.run(
        `INSERT INTO check_in (day, energy, body, mind, sleep_hours, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(day) DO UPDATE SET energy = excluded.energy, body = excluded.body,
           mind = excluded.mind, sleep_hours = excluded.sleep_hours, notes = excluded.notes,
           updated_at = excluded.updated_at`,
        [c.day, c.energy, c.body, c.mind, c.sleepHours, c.notes, t, t],
      );
    },
    async range(from: DayString, to: DayString): Promise<CheckIn[]> {
      const rows = await db.all<Row>(
        'SELECT * FROM check_in WHERE day BETWEEN ? AND ? ORDER BY day',
        [from, to],
      );
      return rows.map(toModel);
    },
  };
}
