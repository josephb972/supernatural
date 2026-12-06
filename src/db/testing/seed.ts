/** Synthetic sample data for tests and development. Not real health data. */
import type { Repositories } from '../index';
import type { PainRegion } from '../models';

export const SEED_TODAY = '2026-12-06';

const at = (day: number, hour: number, min = 0) => new Date(2026, 11, day, hour, min).getTime();
const dayStr = (d: number) => `2026-12-${String(d).padStart(2, '0')}`;

export async function seedSample(r: Repositories): Promise<void> {
  await r.profile.save({ fullName: 'Sample Person', dateOfBirth: '1990-04-02', countryCode: 'GB' });

  // Days 1-6: a check-in every day, pain on most of them.
  const energy = [3, 2, 4, 1, 2, 3] as const;
  const sleep = [7.5, 4.5, 8, 5, 6, null] as const;
  for (let d = 1; d <= 6; d++) {
    await r.checkIns.save({
      day: dayStr(d),
      energy: energy[d - 1]!,
      body: Math.max(1, energy[d - 1]! - 1) as 1 | 2 | 3 | 4 | 5,
      mind: 3,
      sleepHours: sleep[d - 1]!,
      notes: d === 4 ? 'Rough night' : null,
    });
  }
  const shoulder: PainRegion = { region: 'shoulder_right', strength: 7 };
  const hand: PainRegion = { region: 'hand_right', strength: 5 };
  await r.painEntries.create({
    occurredAt: at(2, 8, 30),
    strength: 7,
    regions: [shoulder, hand],
    types: ['burning', 'aching'],
    triggers: ['poor_sleep', 'stress'],
    durationKind: 'few_hours',
    ongoing: false,
    mindState: 2,
    note: 'Started after typing for an hour.',
  });
  await r.painEntries.create({
    occurredAt: at(2, 19, 10),
    strength: 4,
    regions: [{ region: 'lower_back', strength: null }],
    types: ['pressure'],
  });
  await r.painEntries.create({
    occurredAt: at(4, 11, 0),
    strength: 8,
    regions: [{ region: 'hip_left', strength: 8 }],
    types: ['stabbing', 'throbbing'],
    triggers: ['weather'],
    durationKind: 'all_day',
    ongoing: true,
    mindState: 1,
  });
  await r.painEntries.create({
    occurredAt: at(6, 7, 45),
    strength: 3,
    regions: [{ region: 'neck', strength: null }],
  });

  await r.dayPlans.save({
    day: SEED_TODAY,
    mode: 'gentle',
    budget: 8,
    reasoning: 'Energy is low today, so the plan is lighter. Nothing was removed.',
  });
  const standup = await r.planItems.create({
    day: SEED_TODAY,
    title: 'Team call',
    kind: 'event',
    startAt: at(6, 10),
    endAt: at(6, 11),
    costPoints: 3,
    calendarEventId: 'cal-evt-1',
  });
  await r.planItems.create({
    day: SEED_TODAY,
    title: 'Medication and breakfast',
    kind: 'medication',
    startAt: at(6, 9),
    endAt: at(6, 9, 30),
    costPoints: 1,
    essential: true,
  });
  await r.planItems.create({ title: 'Reply to forms', kind: 'task', costPoints: 2 });
  await r.planItems.place(
    standup.id,
    { day: dayStr(7), startAt: at(7, 10), endAt: at(7, 11) },
    'moved',
  );

  await r.conditions.add({
    name: 'Sample condition A',
    kind: 'physical',
    sinceYear: 2015,
    note: null,
  });
  await r.conditions.add({
    name: 'Sample condition B',
    kind: 'mental',
    sinceYear: null,
    note: 'Worse on heavy days',
  });
  await r.medications.add({
    name: 'Sample medicine',
    dose: '10 mg',
    scheduleNote: 'Morning',
    prescriber: 'Dr Example',
    active: true,
  });
  await r.allergies.add({ substance: 'Sample allergen', reaction: 'Rash' });
  await r.clinicians.add({
    name: 'Dr Example',
    speciality: 'Rheumatology',
    practice: 'Example Practice',
    phone: '000 0000',
    nextVisitDay: '2027-01-15',
  });
  await r.emergencyContacts.add({
    name: 'Sample Contact',
    relationship: 'Friend',
    phone: '111 1111',
    sortOrder: 0,
  });
  await r.settings.setBool('biometricLock', true);
}
