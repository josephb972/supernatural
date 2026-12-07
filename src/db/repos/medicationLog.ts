import {
  MEDICATION_STATUSES,
  type DayString,
  type MedicationLogEntry,
  type MedicationStatus,
} from '../models';
import { ValidationError, type Db, type Services } from '../types';
import { assertDay, assertOneOf } from '../validate';
import { localDay } from '@/lib/dates';

interface Row {
  id: string;
  medication_id: string;
  day: string;
  scheduled_time: string | null;
  status: string;
  logged_at: number;
}

const toModel = (r: Row): MedicationLogEntry => ({
  id: r.id,
  medicationId: r.medication_id,
  day: r.day,
  scheduledTime: r.scheduled_time,
  status: r.status as MedicationStatus,
  loggedAt: r.logged_at,
});

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/** Records what she did with a dose. It records only; it never advises and never counts "misses". */
export function medicationLogRepo(db: Db, s: Services) {
  return {
    async record(i: {
      medicationId: string;
      status: MedicationStatus;
      scheduledTime?: string | null;
    }): Promise<MedicationLogEntry> {
      assertOneOf('status', i.status, MEDICATION_STATUSES);
      if (i.scheduledTime != null && !TIME_RE.test(i.scheduledTime)) {
        throw new ValidationError('That time is not valid. Use hours and minutes, like 08:30.');
      }
      if (!(await db.get('SELECT id FROM medication WHERE id = ?', [i.medicationId]))) {
        throw new ValidationError('That medication no longer exists');
      }
      const at = s.now();
      const day = localDay(at);
      assertDay('day', day);
      const id = s.newId();
      await db.run(
        'INSERT INTO medication_log (id, medication_id, day, scheduled_time, status, logged_at) VALUES (?,?,?,?,?,?)',
        [id, i.medicationId, day, i.scheduledTime ?? null, i.status, at],
      );
      return toModel((await db.get<Row>('SELECT * FROM medication_log WHERE id = ?', [id]))!);
    },
    async listByDay(day: DayString): Promise<MedicationLogEntry[]> {
      const rows = await db.all<Row>(
        'SELECT * FROM medication_log WHERE day = ? ORDER BY logged_at',
        [day],
      );
      return rows.map(toModel);
    },
    async listBetween(from: DayString, to: DayString): Promise<MedicationLogEntry[]> {
      const rows = await db.all<Row>(
        'SELECT * FROM medication_log WHERE day BETWEEN ? AND ? ORDER BY logged_at',
        [from, to],
      );
      return rows.map(toModel);
    },
  };
}
