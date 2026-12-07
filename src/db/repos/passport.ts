import {
  CONDITION_KINDS,
  type Allergy,
  type Clinician,
  type Condition,
  type ConditionKind,
  type EmergencyContact,
  type Medication,
} from '../models';
import { ValidationError, type Db, type Services } from '../types';
import { assertDay, assertInt, assertOneOf, assertText, b2i, i2b } from '../validate';

type WithoutId<T extends { id: string }> = Omit<T, 'id'>;

async function exists(db: Db, table: string, id: string): Promise<void> {
  if (!(await db.get(`SELECT id FROM ${table} WHERE id = ?`, [id]))) {
    throw new ValidationError('That item no longer exists');
  }
}

export function conditionRepo(db: Db, s: Services) {
  type Row = {
    id: string;
    name: string;
    kind: string;
    since_year: number | null;
    note: string | null;
  };
  const toModel = (r: Row): Condition => ({
    id: r.id,
    name: r.name,
    kind: r.kind as ConditionKind,
    sinceYear: r.since_year,
    note: r.note,
  });
  const check = (c: WithoutId<Condition>) => {
    assertText('name', c.name);
    assertOneOf('kind', c.kind, CONDITION_KINDS);
    if (c.sinceYear !== null) assertInt('sinceYear', c.sinceYear, 1900, 2100);
  };
  return {
    async list(): Promise<Condition[]> {
      return (await db.all<Row>('SELECT * FROM condition ORDER BY created_at')).map(toModel);
    },
    async add(c: WithoutId<Condition>): Promise<Condition> {
      check(c);
      const id = s.newId();
      const t = s.now();
      await db.run(
        'INSERT INTO condition (id, name, kind, since_year, note, created_at, updated_at) VALUES (?,?,?,?,?,?,?)',
        [id, c.name, c.kind, c.sinceYear, c.note, t, t],
      );
      return { id, ...c };
    },
    async update(c: Condition): Promise<void> {
      check(c);
      await exists(db, 'condition', c.id);
      await db.run(
        'UPDATE condition SET name = ?, kind = ?, since_year = ?, note = ?, updated_at = ? WHERE id = ?',
        [c.name, c.kind, c.sinceYear, c.note, s.now(), c.id],
      );
    },
    async remove(id: string): Promise<void> {
      await db.run('DELETE FROM condition WHERE id = ?', [id]);
    },
  };
}

export function medicationRepo(db: Db, s: Services) {
  type Row = {
    id: string;
    name: string;
    dose: string | null;
    schedule_note: string | null;
    prescriber: string | null;
    active: number;
  };
  const toModel = (r: Row): Medication => ({
    id: r.id,
    name: r.name,
    dose: r.dose,
    scheduleNote: r.schedule_note,
    prescriber: r.prescriber,
    active: i2b(r.active),
  });
  return {
    /** Active medication first; stopped medication stays listed for history. */
    async list(): Promise<Medication[]> {
      return (await db.all<Row>('SELECT * FROM medication ORDER BY active DESC, created_at')).map(
        toModel,
      );
    },
    async add(m: WithoutId<Medication>): Promise<Medication> {
      assertText('name', m.name);
      const id = s.newId();
      const t = s.now();
      await db.run(
        'INSERT INTO medication (id, name, dose, schedule_note, prescriber, active, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)',
        [id, m.name, m.dose, m.scheduleNote, m.prescriber, b2i(m.active), t, t],
      );
      return { id, ...m };
    },
    async update(m: Medication): Promise<void> {
      assertText('name', m.name);
      await exists(db, 'medication', m.id);
      await db.run(
        'UPDATE medication SET name = ?, dose = ?, schedule_note = ?, prescriber = ?, active = ?, updated_at = ? WHERE id = ?',
        [m.name, m.dose, m.scheduleNote, m.prescriber, b2i(m.active), s.now(), m.id],
      );
    },
    async remove(id: string): Promise<void> {
      await db.run('DELETE FROM medication WHERE id = ?', [id]);
    },
  };
}

export function allergyRepo(db: Db, s: Services) {
  type Row = { id: string; substance: string; reaction: string | null };
  const toModel = (r: Row): Allergy => ({ id: r.id, substance: r.substance, reaction: r.reaction });
  return {
    async list(): Promise<Allergy[]> {
      return (await db.all<Row>('SELECT * FROM allergy ORDER BY created_at')).map(toModel);
    },
    async add(a: WithoutId<Allergy>): Promise<Allergy> {
      assertText('substance', a.substance);
      const id = s.newId();
      const t = s.now();
      await db.run(
        'INSERT INTO allergy (id, substance, reaction, created_at, updated_at) VALUES (?,?,?,?,?)',
        [id, a.substance, a.reaction, t, t],
      );
      return { id, ...a };
    },
    async update(a: Allergy): Promise<void> {
      assertText('substance', a.substance);
      await exists(db, 'allergy', a.id);
      await db.run('UPDATE allergy SET substance = ?, reaction = ?, updated_at = ? WHERE id = ?', [
        a.substance,
        a.reaction,
        s.now(),
        a.id,
      ]);
    },
    async remove(id: string): Promise<void> {
      await db.run('DELETE FROM allergy WHERE id = ?', [id]);
    },
  };
}

export function clinicianRepo(db: Db, s: Services) {
  type Row = {
    id: string;
    name: string;
    speciality: string | null;
    practice: string | null;
    phone: string | null;
    next_visit_day: string | null;
  };
  const toModel = (r: Row): Clinician => ({
    id: r.id,
    name: r.name,
    speciality: r.speciality,
    practice: r.practice,
    phone: r.phone,
    nextVisitDay: r.next_visit_day,
  });
  const check = (c: WithoutId<Clinician>) => {
    assertText('name', c.name);
    if (c.nextVisitDay !== null) assertDay('nextVisitDay', c.nextVisitDay);
  };
  return {
    async list(): Promise<Clinician[]> {
      return (await db.all<Row>('SELECT * FROM clinician ORDER BY created_at')).map(toModel);
    },
    async add(c: WithoutId<Clinician>): Promise<Clinician> {
      check(c);
      const id = s.newId();
      const t = s.now();
      await db.run(
        'INSERT INTO clinician (id, name, speciality, practice, phone, next_visit_day, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?)',
        [id, c.name, c.speciality, c.practice, c.phone, c.nextVisitDay, t, t],
      );
      return { id, ...c };
    },
    async update(c: Clinician): Promise<void> {
      check(c);
      await exists(db, 'clinician', c.id);
      await db.run(
        'UPDATE clinician SET name = ?, speciality = ?, practice = ?, phone = ?, next_visit_day = ?, updated_at = ? WHERE id = ?',
        [c.name, c.speciality, c.practice, c.phone, c.nextVisitDay, s.now(), c.id],
      );
    },
    async remove(id: string): Promise<void> {
      await db.run('DELETE FROM clinician WHERE id = ?', [id]);
    },
  };
}

export function emergencyContactRepo(db: Db, s: Services) {
  type Row = {
    id: string;
    name: string;
    relationship: string | null;
    phone: string;
    sort_order: number;
  };
  const toModel = (r: Row): EmergencyContact => ({
    id: r.id,
    name: r.name,
    relationship: r.relationship,
    phone: r.phone,
    sortOrder: r.sort_order,
  });
  const check = (c: WithoutId<EmergencyContact>) => {
    assertText('name', c.name);
    assertText('phone', c.phone);
  };
  return {
    /** First in the list is the contact shown in Flare mode. */
    async list(): Promise<EmergencyContact[]> {
      return (
        await db.all<Row>('SELECT * FROM emergency_contact ORDER BY sort_order, created_at')
      ).map(toModel);
    },
    async add(c: WithoutId<EmergencyContact>): Promise<EmergencyContact> {
      check(c);
      const id = s.newId();
      const t = s.now();
      await db.run(
        'INSERT INTO emergency_contact (id, name, relationship, phone, sort_order, created_at, updated_at) VALUES (?,?,?,?,?,?,?)',
        [id, c.name, c.relationship, c.phone, c.sortOrder, t, t],
      );
      return { id, ...c };
    },
    async update(c: EmergencyContact): Promise<void> {
      check(c);
      await exists(db, 'emergency_contact', c.id);
      await db.run(
        'UPDATE emergency_contact SET name = ?, relationship = ?, phone = ?, sort_order = ?, updated_at = ? WHERE id = ?',
        [c.name, c.relationship, c.phone, c.sortOrder, s.now(), c.id],
      );
    },
    async remove(id: string): Promise<void> {
      await db.run('DELETE FROM emergency_contact WHERE id = ?', [id]);
    },
  };
}
