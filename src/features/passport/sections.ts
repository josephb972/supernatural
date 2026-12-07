import type { Repositories } from '@/db';
import type { Allergy, Clinician, Condition, EmergencyContact, Medication } from '@/db/models';

export type Values = Record<string, string>;

export interface Field {
  key: string;
  label: string;
  kind: 'text' | 'choice' | 'switch';
  options?: readonly { value: string; label: string }[];
  required?: boolean;
  keyboard?: 'default' | 'number-pad' | 'phone-pad';
  hint?: string;
}

export interface Section<T extends { id: string } = { id: string }> {
  id: string;
  title: string;
  addLabel: string;
  empty: string;
  fields: Field[];
  blank: Values;
  toValues(t: T): Values;
  fromValues(v: Values): Omit<T, 'id'>;
  describe(t: T): { title: string; detail?: string; tag?: string };
  list(): Promise<T[]>;
  add(x: Omit<T, 'id'>): Promise<T>;
  update(x: T): Promise<void>;
  remove(id: string): Promise<void>;
}

const s = (v: string | null | undefined) => v ?? '';
const n = (v: string): string | null => (v.trim() === '' ? null : v.trim());
const join = (...xs: (string | null | undefined)[]) => xs.filter(Boolean).join(' · ') || undefined;

export function buildSections(r: Repositories): Section<any>[] {
  const conditions: Section<Condition> = {
    id: 'conditions',
    title: 'Conditions',
    addLabel: 'Add condition',
    empty: 'No conditions added yet.',
    fields: [
      { key: 'name', label: 'Condition', kind: 'text', required: true },
      {
        key: 'kind',
        label: 'Type',
        kind: 'choice',
        options: [
          { value: 'physical', label: 'Physical' },
          { value: 'mental', label: 'Mental' },
        ],
      },
      { key: 'sinceYear', label: 'Since (year)', kind: 'text', keyboard: 'number-pad' },
      { key: 'note', label: 'Note', kind: 'text' },
    ],
    blank: { name: '', kind: 'physical', sinceYear: '', note: '' },
    toValues: (c) => ({
      name: c.name,
      kind: c.kind,
      sinceYear: c.sinceYear ? String(c.sinceYear) : '',
      note: s(c.note),
    }),
    fromValues: (v) => ({
      name: v.name!.trim(),
      kind: v.kind === 'mental' ? 'mental' : 'physical',
      sinceYear: n(v.sinceYear ?? '') === null ? null : Number(v.sinceYear),
      note: n(v.note ?? ''),
    }),
    describe: (c) => ({
      title: c.name,
      detail: join(c.sinceYear ? `since ${c.sinceYear}` : null, c.note),
      tag: c.kind === 'mental' ? 'Mental' : 'Physical',
    }),
    list: () => r.conditions.list(),
    add: (x) => r.conditions.add(x),
    update: (x) => r.conditions.update(x),
    remove: (id) => r.conditions.remove(id),
  };

  const medication: Section<Medication> = {
    id: 'medication',
    title: 'Medication',
    addLabel: 'Add medication',
    empty: 'No medication added yet.',
    fields: [
      { key: 'name', label: 'Medication name', kind: 'text', required: true },
      { key: 'dose', label: 'Dose', kind: 'text' },
      { key: 'scheduleNote', label: 'When you take it', kind: 'text' },
      { key: 'prescriber', label: 'Prescriber', kind: 'text' },
      { key: 'active', label: 'Taking it now', kind: 'switch' },
    ],
    blank: { name: '', dose: '', scheduleNote: '', prescriber: '', active: 'true' },
    toValues: (m) => ({
      name: m.name,
      dose: s(m.dose),
      scheduleNote: s(m.scheduleNote),
      prescriber: s(m.prescriber),
      active: String(m.active),
    }),
    fromValues: (v) => ({
      name: v.name!.trim(),
      dose: n(v.dose ?? ''),
      scheduleNote: n(v.scheduleNote ?? ''),
      prescriber: n(v.prescriber ?? ''),
      active: v.active !== 'false',
    }),
    describe: (m) => ({
      title: m.name,
      detail: join(m.dose, m.scheduleNote, m.prescriber, m.active ? null : 'not taking now'),
    }),
    list: () => r.medications.list(),
    add: (x) => r.medications.add(x),
    update: (x) => r.medications.update(x),
    remove: (id) => r.medications.remove(id),
  };

  const allergies: Section<Allergy> = {
    id: 'allergies',
    title: 'Allergies',
    addLabel: 'Add allergy',
    empty: 'No allergies added yet.',
    fields: [
      { key: 'substance', label: 'Allergic to', kind: 'text', required: true },
      { key: 'reaction', label: 'What happens', kind: 'text' },
    ],
    blank: { substance: '', reaction: '' },
    toValues: (a) => ({ substance: a.substance, reaction: s(a.reaction) }),
    fromValues: (v) => ({ substance: v.substance!.trim(), reaction: n(v.reaction ?? '') }),
    describe: (a) => ({ title: a.substance, detail: a.reaction ?? undefined }),
    list: () => r.allergies.list(),
    add: (x) => r.allergies.add(x),
    update: (x) => r.allergies.update(x),
    remove: (id) => r.allergies.remove(id),
  };

  const team: Section<Clinician> = {
    id: 'team',
    title: 'Care team',
    addLabel: 'Add clinician',
    empty: 'No one added yet.',
    fields: [
      { key: 'name', label: 'Name', kind: 'text', required: true },
      { key: 'speciality', label: 'Speciality', kind: 'text' },
      { key: 'practice', label: 'Practice', kind: 'text' },
      { key: 'phone', label: 'Phone', kind: 'text', keyboard: 'phone-pad' },
      {
        key: 'nextVisitDay',
        label: 'Next visit (year-month-day)',
        kind: 'text',
        hint: 'Like 2026-12-20',
      },
    ],
    blank: { name: '', speciality: '', practice: '', phone: '', nextVisitDay: '' },
    toValues: (c) => ({
      name: c.name,
      speciality: s(c.speciality),
      practice: s(c.practice),
      phone: s(c.phone),
      nextVisitDay: s(c.nextVisitDay),
    }),
    fromValues: (v) => ({
      name: v.name!.trim(),
      speciality: n(v.speciality ?? ''),
      practice: n(v.practice ?? ''),
      phone: n(v.phone ?? ''),
      nextVisitDay: n(v.nextVisitDay ?? ''),
    }),
    describe: (c) => ({
      title: c.name,
      detail: join(
        c.speciality,
        c.practice,
        c.phone,
        c.nextVisitDay ? `next visit ${c.nextVisitDay}` : null,
      ),
    }),
    list: () => r.clinicians.list(),
    add: (x) => r.clinicians.add(x),
    update: (x) => r.clinicians.update(x),
    remove: (id) => r.clinicians.remove(id),
  };

  const emergency: Section<EmergencyContact> = {
    id: 'emergency',
    title: 'Emergency contact',
    addLabel: 'Add emergency contact',
    empty: 'No emergency contact yet.',
    fields: [
      { key: 'name', label: 'Name', kind: 'text', required: true },
      { key: 'relationship', label: 'Relationship', kind: 'text' },
      { key: 'phone', label: 'Phone', kind: 'text', keyboard: 'phone-pad', required: true },
    ],
    blank: { name: '', relationship: '', phone: '' },
    toValues: (c) => ({
      name: c.name,
      relationship: s(c.relationship),
      phone: c.phone,
      sortOrder: String(c.sortOrder),
    }),
    fromValues: (v) => ({
      name: v.name!.trim(),
      relationship: n(v.relationship ?? ''),
      phone: (v.phone ?? '').trim(),
      sortOrder: 0,
    }),
    describe: (c) => ({ title: c.name, detail: join(c.relationship, c.phone) }),
    list: () => r.emergencyContacts.list(),
    add: (x) => r.emergencyContacts.add(x),
    update: (x) => r.emergencyContacts.update(x),
    remove: (id) => r.emergencyContacts.remove(id),
  };

  return [conditions, medication, allergies, team, emergency];
}
