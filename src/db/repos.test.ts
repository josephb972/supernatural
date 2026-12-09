import { ValidationError } from './types';
import { createTestRepos } from './testing/nodeSqlite';
import type { PainEntryInput } from './repos/painEntry';

const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).getTime();
const minimal = (over: Partial<PainEntryInput> = {}): PainEntryInput => ({
  occurredAt: at(6, 10),
  strength: 6,
  regions: [{ region: 'neck', strength: null }],
  ...over,
});

describe('profile', () => {
  it('returns an empty profile before anything is saved, then upserts', async () => {
    const { repos } = await createTestRepos();
    expect(await repos.profile.get()).toEqual({
      fullName: '',
      dateOfBirth: null,
      countryCode: null,
    });
    await repos.profile.save({ fullName: 'A', dateOfBirth: '1990-01-02', countryCode: 'GB' });
    await repos.profile.save({ fullName: 'B', dateOfBirth: null, countryCode: 'GB' });
    expect(await repos.profile.get()).toEqual({
      fullName: 'B',
      dateOfBirth: null,
      countryCode: 'GB',
    });
  });

  it('rejects an invalid date of birth', async () => {
    const { repos } = await createTestRepos();
    await expect(
      repos.profile.save({ fullName: 'A', dateOfBirth: '1990-02-31', countryCode: null }),
    ).rejects.toThrow(ValidationError);
  });
});

describe('check-ins', () => {
  const base = {
    day: '2026-12-06',
    energy: 3,
    body: 2,
    mind: 4,
    sleepHours: 6.5,
    notes: 'ok',
  } as const;

  it('saves and reads back one check-in per day, editing in place', async () => {
    const { repos, clock } = await createTestRepos();
    await repos.checkIns.save(base);
    clock.set(clock.now() + 1000);
    await repos.checkIns.save({ ...base, energy: 1, notes: null });
    expect(await repos.checkIns.get('2026-12-06')).toEqual({ ...base, energy: 1, notes: null });
    expect(await repos.checkIns.range('2026-12-01', '2026-12-31')).toHaveLength(1);
  });

  it('returns null for a day without a check-in', async () => {
    const { repos } = await createTestRepos();
    expect(await repos.checkIns.get('2026-12-06')).toBeNull();
  });

  it.each([
    ['energy 0', { energy: 0 }],
    ['energy 6', { energy: 6 }],
    ['body 2.5', { body: 2.5 }],
    ['bad day', { day: '2026-99-99' }],
    ['sleep 25', { sleepHours: 25 }],
    ['sleep -1', { sleepHours: -1 }],
  ])('rejects %s', async (_n, over) => {
    const { repos } = await createTestRepos();
    await expect(repos.checkIns.save({ ...base, ...over } as never)).rejects.toThrow(
      ValidationError,
    );
  });

  it('allows sleep to be skipped', async () => {
    const { repos } = await createTestRepos();
    await repos.checkIns.save({ ...base, sleepHours: null });
    expect((await repos.checkIns.get(base.day))?.sleepHours).toBeNull();
  });

  it('lists a range oldest first', async () => {
    const { repos } = await createTestRepos();
    await repos.checkIns.save({ ...base, day: '2026-12-05' });
    await repos.checkIns.save({ ...base, day: '2026-12-03' });
    await repos.checkIns.save({ ...base, day: '2026-12-09' });
    const days = (await repos.checkIns.range('2026-12-01', '2026-12-06')).map((c) => c.day);
    expect(days).toEqual(['2026-12-03', '2026-12-05']);
  });
});

describe('pain entries', () => {
  it('saves with only a region and a strength', async () => {
    const { repos } = await createTestRepos();
    const e = await repos.painEntries.create(minimal());
    expect(e).toMatchObject({
      id: 'id-1',
      day: '2026-12-06',
      strength: 6,
      regions: [{ region: 'neck', strength: null }],
      types: [],
      triggers: [],
      durationKind: null,
      ongoing: false,
      mindState: null,
      note: null,
    });
  });

  it('saves finer regions and still reads entries that use the older broad ones', async () => {
    const { repos } = await createTestRepos();
    const finer = await repos.painEntries.create(
      minimal({
        regions: [
          { region: 'forearm_left', strength: null },
          { region: 'calf_right', strength: 4 },
          { region: 'pelvis', strength: null },
        ],
      }),
    );
    expect(finer.regions.map((r) => r.region)).toEqual(['calf_right', 'forearm_left', 'pelvis']);
    // An entry made before the finer regions existed uses the broad codes and must stay valid.
    const older = await repos.painEntries.create(
      minimal({
        regions: [
          { region: 'arm_left', strength: 5 },
          { region: 'chest', strength: null },
        ],
      }),
    );
    expect(older.regions.map((r) => r.region)).toEqual(['arm_left', 'chest']);
    await expect(
      repos.painEntries.create(
        minimal({ regions: [{ region: 'elbow_up' as never, strength: null }] }),
      ),
    ).rejects.toThrow();
  });

  it('saves a full entry and sorts child lists', async () => {
    const { repos } = await createTestRepos();
    const e = await repos.painEntries.create(
      minimal({
        regions: [
          { region: 'shoulder_right', strength: 7 },
          { region: 'hand_right', strength: 5 },
        ],
        types: ['burning', 'aching', 'burning'],
        triggers: ['stress', 'poor_sleep'],
        durationKind: 'few_hours',
        ongoing: true,
        mindState: 2,
        note: 'typing',
      }),
    );
    expect(e.regions.map((r) => r.region)).toEqual(['hand_right', 'shoulder_right']);
    expect(e.types).toEqual(['aching', 'burning']);
    expect(e.triggers).toEqual(['poor_sleep', 'stress']);
    expect(e).toMatchObject({
      ongoing: true,
      mindState: 2,
      durationKind: 'few_hours',
      note: 'typing',
    });
  });

  it('derives the local day from the time, so late evening stays on its own day', async () => {
    const { repos } = await createTestRepos();
    const e = await repos.painEntries.create(minimal({ occurredAt: at(6, 23, 59) }));
    expect(e.day).toBe('2026-12-06');
  });

  it('updates fields and replaces regions, types and triggers', async () => {
    const { repos } = await createTestRepos();
    const e = await repos.painEntries.create(minimal({ types: ['aching'], triggers: ['food'] }));
    const u = await repos.painEntries.update(
      e.id,
      minimal({
        strength: 2,
        occurredAt: at(5, 8),
        regions: [{ region: 'jaw', strength: 2 }],
        types: ['numb'],
      }),
    );
    expect(u).toMatchObject({
      id: e.id,
      strength: 2,
      day: '2026-12-05',
      types: ['numb'],
      triggers: [],
    });
    expect(u.regions).toEqual([{ region: 'jaw', strength: 2 }]);
  });

  it('refuses to update an entry that does not exist', async () => {
    const { repos } = await createTestRepos();
    await expect(repos.painEntries.update('nope', minimal())).rejects.toThrow(/no longer exists/);
  });

  it('deletes an entry and its children', async () => {
    const { repos, db } = await createTestRepos();
    const e = await repos.painEntries.create(minimal({ types: ['aching'], triggers: ['food'] }));
    await repos.painEntries.delete(e.id);
    expect(await repos.painEntries.get(e.id)).toBeNull();
    for (const t of ['pain_entry_region', 'pain_entry_type', 'pain_entry_trigger']) {
      expect(await db.all(`SELECT * FROM ${t}`)).toHaveLength(0);
    }
  });

  it('lists by day and between days, oldest first, and finds the latest', async () => {
    const { repos } = await createTestRepos();
    expect(await repos.painEntries.latest()).toBeNull();
    await repos.painEntries.create(minimal({ occurredAt: at(6, 18), strength: 1 }));
    await repos.painEntries.create(minimal({ occurredAt: at(6, 8), strength: 2 }));
    await repos.painEntries.create(minimal({ occurredAt: at(3, 12), strength: 3 }));
    await repos.painEntries.create(minimal({ occurredAt: at(1, 12), strength: 4 }));
    expect((await repos.painEntries.listByDay('2026-12-06')).map((e) => e.strength)).toEqual([
      2, 1,
    ]);
    expect(
      (await repos.painEntries.listBetween('2026-12-02', '2026-12-06')).map((e) => e.strength),
    ).toEqual([3, 2, 1]);
    expect(await repos.painEntries.listByDay('2026-12-20')).toEqual([]);
    expect((await repos.painEntries.latest())?.strength).toBe(1);
  });

  it.each<[string, Partial<PainEntryInput>]>([
    ['no region', { regions: [] }],
    ['strength 11', { strength: 11 }],
    ['strength -1', { strength: -1 }],
    ['fractional strength', { strength: 3.5 }],
    ['unknown region', { regions: [{ region: 'elbow' as never, strength: null }] }],
    [
      'duplicate region',
      {
        regions: [
          { region: 'neck', strength: null },
          { region: 'neck', strength: null },
        ],
      },
    ],
    ['region strength 12', { regions: [{ region: 'neck', strength: 12 }] }],
    ['unknown type', { types: ['sparkly' as never] }],
    ['unknown trigger', { triggers: ['moon' as never] }],
    ['unknown duration', { durationKind: 'forever' as never }],
    ['mind state 9', { mindState: 9 as never }],
    ['bad time', { occurredAt: Number.NaN }],
  ])('rejects %s', async (_n, over) => {
    const { repos } = await createTestRepos();
    await expect(repos.painEntries.create(minimal(over))).rejects.toThrow(ValidationError);
    expect(await repos.painEntries.latest()).toBeNull();
  });

  it('writes nothing if saving the children fails (atomic create)', async () => {
    const { repos, db } = await createTestRepos();
    await db.exec(
      "CREATE TRIGGER boom BEFORE INSERT ON pain_entry_type BEGIN SELECT RAISE(ABORT, 'boom'); END",
    );
    await expect(repos.painEntries.create(minimal({ types: ['aching'] }))).rejects.toThrow('boom');
    expect(await db.all('SELECT * FROM pain_entry')).toHaveLength(0);
  });
});

describe('day plans', () => {
  it('saves, reads and edits a day plan', async () => {
    const { repos } = await createTestRepos();
    expect(await repos.dayPlans.get('2026-12-06')).toBeNull();
    await repos.dayPlans.save({ day: '2026-12-06', mode: 'rest', budget: 4, reasoning: 'why' });
    await repos.dayPlans.save({ day: '2026-12-06', mode: 'full', budget: 16, reasoning: 'again' });
    expect(await repos.dayPlans.get('2026-12-06')).toEqual({
      day: '2026-12-06',
      mode: 'full',
      budget: 16,
      reasoning: 'again',
    });
  });

  it.each([
    ['unknown mode', { mode: 'heroic' }],
    ['negative budget', { budget: -1 }],
    ['bad day', { day: 'x' }],
  ])('rejects %s', async (_n, over) => {
    const { repos } = await createTestRepos();
    await expect(
      repos.dayPlans.save({
        day: '2026-12-06',
        mode: 'rest',
        budget: 4,
        reasoning: '',
        ...over,
      } as never),
    ).rejects.toThrow(ValidationError);
  });
});

describe('plan items', () => {
  const item = {
    title: 'Call',
    kind: 'event' as const,
    day: '2026-12-06',
    startAt: at(6, 10),
    endAt: at(6, 11),
    costPoints: 3,
  };

  it('creates items with defaults and reads them by day in time order', async () => {
    const { repos } = await createTestRepos();
    await repos.planItems.create({ ...item, title: 'Late', startAt: at(6, 15), endAt: at(6, 16) });
    await repos.planItems.create({
      ...item,
      title: 'Untimed',
      startAt: undefined,
      endAt: undefined,
    });
    const early = await repos.planItems.create({
      ...item,
      title: 'Early',
      essential: true,
      calendarEventId: 'e1',
    });
    expect(early).toMatchObject({
      essential: true,
      status: 'kept',
      originDay: null,
      calendarEventId: 'e1',
    });
    expect((await repos.planItems.listByDay('2026-12-06')).map((i) => i.title)).toEqual([
      'Early',
      'Late',
      'Untimed',
    ]);
  });

  it('keeps unplaced tasks in a backlog', async () => {
    const { repos } = await createTestRepos();
    await repos.planItems.create({ title: 'Forms', kind: 'task' });
    expect((await repos.planItems.listBacklog()).map((i) => i.title)).toEqual(['Forms']);
    expect(await repos.planItems.get('missing')).toBeNull();
  });

  it('moves an item, remembers where it came from, and can undo', async () => {
    const { repos } = await createTestRepos();
    const it0 = await repos.planItems.create(item);
    const moved = await repos.planItems.place(
      it0.id,
      { day: '2026-12-07', startAt: at(7, 10), endAt: at(7, 11) },
      'moved',
    );
    expect(moved).toMatchObject({
      day: '2026-12-07',
      status: 'moved',
      originDay: '2026-12-06',
      originStartAt: at(6, 10),
      originEndAt: at(6, 11),
    });
    expect((await repos.planItems.listMovedFrom('2026-12-06')).map((i) => i.id)).toEqual([it0.id]);
    const back = await repos.planItems.undo(it0.id);
    expect(back).toMatchObject({
      day: '2026-12-06',
      startAt: at(6, 10),
      endAt: at(6, 11),
      status: 'kept',
      originDay: null,
    });
    expect(await repos.planItems.listMovedFrom('2026-12-06')).toEqual([]);
  });

  it('keeps the very first origin across repeated moves', async () => {
    const { repos } = await createTestRepos();
    const it0 = await repos.planItems.create(item);
    await repos.planItems.place(
      it0.id,
      { day: '2026-12-07', startAt: at(7, 10), endAt: at(7, 11) },
      'moved',
    );
    const again = await repos.planItems.place(
      it0.id,
      { day: '2026-12-08', startAt: at(8, 10), endAt: at(8, 11) },
      'moved',
    );
    expect(again.originDay).toBe('2026-12-06');
    expect((await repos.planItems.undo(it0.id)).day).toBe('2026-12-06');
  });

  it('shortens an item in place and can undo the shortening', async () => {
    const { repos } = await createTestRepos();
    const it0 = await repos.planItems.create(item);
    const s = await repos.planItems.place(
      it0.id,
      { day: '2026-12-06', startAt: at(6, 10), endAt: at(6, 10, 30) },
      'shortened',
    );
    expect(s).toMatchObject({ status: 'shortened', endAt: at(6, 10, 30), originEndAt: at(6, 11) });
    expect((await repos.planItems.undo(it0.id)).endAt).toBe(at(6, 11));
  });

  it('can move an item back to the backlog without losing it', async () => {
    const { repos } = await createTestRepos();
    const it0 = await repos.planItems.create(item);
    await repos.planItems.place(it0.id, { day: null, startAt: null, endAt: null }, 'moved');
    expect((await repos.planItems.listBacklog()).map((i) => i.id)).toEqual([it0.id]);
  });

  it('undo on an untouched item changes nothing', async () => {
    const { repos } = await createTestRepos();
    const it0 = await repos.planItems.create(item);
    expect(await repos.planItems.undo(it0.id)).toEqual(it0);
  });

  it('never loses an item however it is moved (property check)', async () => {
    const { repos, db } = await createTestRepos();
    const ids: string[] = [];
    for (let i = 0; i < 12; i++) {
      ids.push(
        (
          await repos.planItems.create({
            ...item,
            title: `t${i}`,
            day: i % 3 === 0 ? null : '2026-12-06',
          })
        ).id,
      );
    }
    let seed = 42;
    const rand = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
    const statuses = ['moved', 'shortened', 'optional', 'bonus', 'kept'] as const;
    for (let step = 0; step < 200; step++) {
      const id = ids[Math.floor(rand() * ids.length)]!;
      if (rand() < 0.2) {
        await repos.planItems.undo(id);
      } else {
        const day =
          rand() < 0.2 ? null : `2026-12-${String(6 + Math.floor(rand() * 5)).padStart(2, '0')}`;
        await repos.planItems.place(
          id,
          { day, startAt: null, endAt: null },
          statuses[Math.floor(rand() * statuses.length)]!,
        );
      }
      expect((await db.all('SELECT id FROM plan_item')).length).toBe(ids.length);
    }
  });

  it('has no way to delete an item', async () => {
    const { repos } = await createTestRepos();
    expect(Object.keys(repos.planItems)).not.toEqual(expect.arrayContaining(['delete']));
    expect(Object.keys(repos.planItems)).not.toEqual(expect.arrayContaining(['remove']));
  });

  it.each([
    ['empty title', { title: '  ' }],
    ['unknown kind', { kind: 'party' }],
    ['unknown status', { status: 'lost' }],
    ['negative cost', { costPoints: -1 }],
    ['bad day', { day: '2026-00-00' }],
    ['ends before start', { startAt: at(6, 11), endAt: at(6, 10) }],
    ['bad start', { startAt: -5 }],
    ['bad end', { endAt: Number.NaN }],
  ])('rejects %s on create', async (_n, over) => {
    const { repos } = await createTestRepos();
    await expect(repos.planItems.create({ ...item, ...over } as never)).rejects.toThrow(
      ValidationError,
    );
  });

  it('rejects bad placements and unknown items', async () => {
    const { repos } = await createTestRepos();
    const it0 = await repos.planItems.create(item);
    await expect(
      repos.planItems.place(
        it0.id,
        { day: '2026-12-07', startAt: at(7, 11), endAt: at(7, 10) },
        'moved',
      ),
    ).rejects.toThrow(ValidationError);
    await expect(
      repos.planItems.place(it0.id, { day: 'bad', startAt: null, endAt: null }, 'moved'),
    ).rejects.toThrow(ValidationError);
    await expect(
      repos.planItems.place(it0.id, { day: null, startAt: null, endAt: null }, 'gone' as never),
    ).rejects.toThrow(ValidationError);
    await expect(
      repos.planItems.place('nope', { day: null, startAt: null, endAt: null }, 'moved'),
    ).rejects.toThrow(/no longer exists/);
    await expect(repos.planItems.undo('nope')).rejects.toThrow(/no longer exists/);
  });
});

describe('passport repositories', () => {
  it('conditions: add, list, update, remove, validate', async () => {
    const { repos } = await createTestRepos();
    const c = await repos.conditions.add({
      name: 'A',
      kind: 'physical',
      sinceYear: 2015,
      note: null,
    });
    await repos.conditions.add({ name: 'B', kind: 'mental', sinceYear: null, note: 'n' });
    await repos.conditions.update({ ...c, name: 'A2', kind: 'mental' });
    expect((await repos.conditions.list()).map((x) => [x.name, x.kind])).toEqual([
      ['A2', 'mental'],
      ['B', 'mental'],
    ]);
    await repos.conditions.remove(c.id);
    expect(await repos.conditions.list()).toHaveLength(1);
    await expect(
      repos.conditions.add({ name: '', kind: 'physical', sinceYear: null, note: null }),
    ).rejects.toThrow(ValidationError);
    await expect(
      repos.conditions.add({ name: 'x', kind: 'weird' as never, sinceYear: null, note: null }),
    ).rejects.toThrow(ValidationError);
    await expect(
      repos.conditions.add({ name: 'x', kind: 'physical', sinceYear: 1800, note: null }),
    ).rejects.toThrow(ValidationError);
    await expect(
      repos.conditions.update({
        id: 'nope',
        name: 'x',
        kind: 'physical',
        sinceYear: null,
        note: null,
      }),
    ).rejects.toThrow(/no longer exists/);
  });

  it('medication: active first, update, remove, validate', async () => {
    const { repos } = await createTestRepos();
    const stopped = await repos.medications.add({
      name: 'Old',
      dose: null,
      scheduleNote: null,
      prescriber: null,
      active: true,
    });
    await repos.medications.add({
      name: 'New',
      dose: '5 mg',
      scheduleNote: 'AM',
      prescriber: 'Dr',
      active: true,
    });
    await repos.medications.update({ ...stopped, active: false });
    expect((await repos.medications.list()).map((m) => [m.name, m.active])).toEqual([
      ['New', true],
      ['Old', false],
    ]);
    await repos.medications.remove(stopped.id);
    expect(await repos.medications.list()).toHaveLength(1);
    await expect(
      repos.medications.add({
        name: ' ',
        dose: null,
        scheduleNote: null,
        prescriber: null,
        active: true,
      }),
    ).rejects.toThrow(ValidationError);
    await expect(
      repos.medications.update({
        id: 'nope',
        name: 'x',
        dose: null,
        scheduleNote: null,
        prescriber: null,
        active: true,
      }),
    ).rejects.toThrow(/no longer exists/);
    await expect(repos.medications.update({ ...stopped, name: '' })).rejects.toThrow(
      ValidationError,
    );
  });

  it('allergies: add, list, update, remove, validate', async () => {
    const { repos } = await createTestRepos();
    const a = await repos.allergies.add({ substance: 'Nuts', reaction: null });
    await repos.allergies.update({ ...a, reaction: 'Hives' });
    expect(await repos.allergies.list()).toEqual([
      { id: a.id, substance: 'Nuts', reaction: 'Hives' },
    ]);
    await repos.allergies.remove(a.id);
    expect(await repos.allergies.list()).toEqual([]);
    await expect(repos.allergies.add({ substance: '', reaction: null })).rejects.toThrow(
      ValidationError,
    );
    await expect(
      repos.allergies.update({ id: 'nope', substance: 'x', reaction: null }),
    ).rejects.toThrow(/no longer exists/);
    await expect(repos.allergies.update({ ...a, substance: '' })).rejects.toThrow(ValidationError);
  });

  it('care team: add, list, update, remove, validate', async () => {
    const { repos } = await createTestRepos();
    const c = await repos.clinicians.add({
      name: 'Dr A',
      speciality: 'GP',
      practice: null,
      phone: null,
      nextVisitDay: '2027-01-02',
    });
    await repos.clinicians.update({ ...c, nextVisitDay: null, phone: '123' });
    expect(await repos.clinicians.list()).toEqual([{ ...c, nextVisitDay: null, phone: '123' }]);
    await repos.clinicians.remove(c.id);
    expect(await repos.clinicians.list()).toEqual([]);
    await expect(
      repos.clinicians.add({
        name: '',
        speciality: null,
        practice: null,
        phone: null,
        nextVisitDay: null,
      }),
    ).rejects.toThrow(ValidationError);
    await expect(
      repos.clinicians.add({
        name: 'x',
        speciality: null,
        practice: null,
        phone: null,
        nextVisitDay: 'soon',
      }),
    ).rejects.toThrow(ValidationError);
    await expect(
      repos.clinicians.update({
        id: 'nope',
        name: 'x',
        speciality: null,
        practice: null,
        phone: null,
        nextVisitDay: null,
      }),
    ).rejects.toThrow(/no longer exists/);
  });

  it('emergency contacts: ordered by sort order, update, remove, validate', async () => {
    const { repos } = await createTestRepos();
    const b = await repos.emergencyContacts.add({
      name: 'B',
      relationship: null,
      phone: '2',
      sortOrder: 1,
    });
    await repos.emergencyContacts.add({
      name: 'A',
      relationship: 'Friend',
      phone: '1',
      sortOrder: 0,
    });
    expect((await repos.emergencyContacts.list()).map((c) => c.name)).toEqual(['A', 'B']);
    await repos.emergencyContacts.update({ ...b, sortOrder: -1 });
    expect((await repos.emergencyContacts.list()).map((c) => c.name)).toEqual(['B', 'A']);
    await repos.emergencyContacts.remove(b.id);
    expect(await repos.emergencyContacts.list()).toHaveLength(1);
    await expect(
      repos.emergencyContacts.add({ name: 'x', relationship: null, phone: '', sortOrder: 0 }),
    ).rejects.toThrow(ValidationError);
    await expect(
      repos.emergencyContacts.update({
        id: 'nope',
        name: 'x',
        relationship: null,
        phone: '1',
        sortOrder: 0,
      }),
    ).rejects.toThrow(/no longer exists/);
  });
});

describe('settings', () => {
  it('stores strings and booleans with fallbacks', async () => {
    const { repos } = await createTestRepos();
    expect(await repos.settings.get('k')).toBeNull();
    expect(await repos.settings.getBool('lock', true)).toBe(true);
    await repos.settings.set('k', 'v');
    await repos.settings.set('k', 'v2');
    await repos.settings.setBool('lock', false);
    expect(await repos.settings.get('k')).toBe('v2');
    expect(await repos.settings.getBool('lock', true)).toBe(false);
    await repos.settings.setBool('lock', true);
    expect(await repos.settings.getBool('lock', false)).toBe(true);
    await repos.settings.remove('k');
    expect(await repos.settings.get('k')).toBeNull();
  });
});
