import { createTestRepos } from '@/db/testing/nodeSqlite';
import { fakeCalendar } from '@/lib/calendar/testing';
import { localStartOfDay } from '@/lib/dates';

import { eventCost, getChoice, importDay, setChoice } from './calendarSync';
import { buildPlan, withMode, withPinned } from './service';

const DAY = '2026-12-06';
const NEXT = '2026-12-07';
const at = (h: number, m = 0) => localStartOfDay(DAY) + (h * 60 + m) * 60_000;

async function setup(energy: 1 | 2 | 3 | 4 | 5 = 3) {
  const { repos } = await createTestRepos();
  await repos.checkIns.save({ day: DAY, energy, body: 3, mind: 3, sleepHours: null, notes: null });
  const cal = fakeCalendar('granted');
  cal.own = [
    { id: 'ev-gp', title: 'GP phone call', startAt: at(14), endAt: at(14, 30), allDay: false },
    { id: 'ev-big', title: 'Hospital visit', startAt: at(10), endAt: at(13), allDay: false },
    { id: 'ev-bday', title: 'Birthday', startAt: at(0), endAt: at(23, 59), allDay: true },
  ];
  return { repos, cal };
}

describe('eventCost', () => {
  it.each([
    [0, 1],
    [15, 1],
    [30, 1],
    [31, 2],
    [60, 2],
    [90, 3],
    [180, 4],
    [600, 4],
  ])('%i minutes -> %i points', (min, pts) => {
    expect(eventCost(0, min * 60_000)).toBe(pts);
  });
});

describe('importDay', () => {
  it('imports timed events with only id, title, times and a cost, and skips all-day ones', async () => {
    const { repos, cal } = await setup();
    expect(await importDay(repos, cal, DAY)).toBe(2);
    const items = await repos.planItems.listByDay(DAY);
    expect(items.map((i) => i.title).sort()).toEqual(['GP phone call', 'Hospital visit']);
    expect(items.find((i) => i.calendarEventId === 'ev-big')).toMatchObject({
      kind: 'event',
      essential: false,
      costPoints: 4,
      startAt: at(10),
      endAt: at(13),
    });
  });

  it('does not import the same event twice, even after it was moved away', async () => {
    const { repos, cal } = await setup();
    await importDay(repos, cal, DAY);
    expect(await importDay(repos, cal, DAY)).toBe(0);
    await buildPlan(repos, DAY, withMode('rest'));
    expect(await importDay(repos, cal, DAY)).toBe(0);
    expect(
      (await repos.planItems.listByDay(DAY)).length +
        (await repos.planItems.listByDay(NEXT)).length,
    ).toBe(2);
  });

  it('trims long titles and names empty ones kindly', async () => {
    const { repos, cal } = await setup();
    cal.own = [
      { id: 'a', title: 'x'.repeat(300), startAt: at(9), endAt: at(10), allDay: false },
      { id: 'b', title: '   ', startAt: at(11), endAt: at(12), allDay: false },
      { id: 'c', title: 'backwards', startAt: at(13), endAt: at(12), allDay: false },
    ];
    await importDay(repos, cal, DAY);
    const titles = (await repos.planItems.listByDay(DAY)).map((i) => i.title);
    expect(titles).toContain('Calendar event');
    expect(titles.find((t) => t.startsWith('xxx'))).toHaveLength(120);
    expect(titles).not.toContain('backwards');
  });
});

describe('choice', () => {
  it('starts unset and stores allowed or declined', async () => {
    const { repos } = await createTestRepos();
    expect(await getChoice(repos)).toBeNull();
    await setChoice(repos, 'declined');
    expect(await getChoice(repos)).toBe('declined');
    await setChoice(repos, 'allowed');
    expect(await getChoice(repos)).toBe('allowed');
    await repos.settings.set('calendar.choice', 'junk');
    expect(await getChoice(repos)).toBeNull();
  });
});

describe('buildPlan with a calendar', () => {
  it('never touches the calendar until she has allowed it', async () => {
    const { repos, cal } = await setup();
    const b = await buildPlan(repos, DAY, undefined, cal);
    expect(cal.calls).toEqual([]);
    expect(b.kind === 'plan' && b.calendar).toBe('off');
    await setChoice(repos, 'declined');
    await buildPlan(repos, DAY, undefined, cal);
    expect(cal.calls).toEqual([]);
  });

  it('works without any calendar at all (denied or unsupported)', async () => {
    const { repos } = await setup();
    await repos.planItems.create({ title: 'Manual walk', kind: 'task', day: DAY, costPoints: 1 });
    const b = await buildPlan(repos, DAY, undefined, null);
    expect(b.kind === 'plan' && b.result.items.map((i) => i.title)).toContain('Manual walk');
  });

  it('imports when allowed and reports "on"', async () => {
    const { repos, cal } = await setup();
    await setChoice(repos, 'allowed');
    const b = await buildPlan(repos, DAY, undefined, cal);
    expect(b.kind === 'plan' && b.calendar).toBe('on');
    expect(b.kind === 'plan' && b.result.items.map((i) => i.title)).toEqual(
      expect.arrayContaining(['GP phone call', 'Hospital visit']),
    );
  });

  it('keeps the plan working if access was switched off later', async () => {
    const { repos, cal } = await setup();
    await setChoice(repos, 'allowed');
    cal.setAccess('denied');
    await repos.planItems.create({ title: 'Manual walk', kind: 'task', day: DAY, costPoints: 1 });
    const b = await buildPlan(repos, DAY, undefined, cal);
    expect(b.kind === 'plan' && b.calendar).toBe('revoked');
    expect(b.kind === 'plan' && b.result.items).toHaveLength(1);
    expect(cal.calls).not.toContain('list');
  });

  it('keeps the plan working if the calendar throws', async () => {
    const { repos, cal } = await setup();
    await setChoice(repos, 'allowed');
    cal.listEvents = async () => {
      throw new Error('boom');
    };
    const b = await buildPlan(repos, DAY, undefined, cal);
    expect(b.kind === 'plan' && b.calendar).toBe('error');
  });

  it('copies a moved event into the Lumen calendar and never edits her own events', async () => {
    const { repos, cal } = await setup();
    await setChoice(repos, 'allowed');
    const ownBefore = JSON.stringify(cal.own);
    await buildPlan(repos, DAY, withMode('rest'), cal);
    expect(cal.calls).toContain('ensure');
    // Rest keeps the big event (4 points, earliest) and moves the 1-point GP call.
    expect([...cal.lumen.values()].map((e) => e.title)).toEqual(['GP phone call']);
    const gp = [...cal.lumen.values()].find((e) => e.title === 'GP phone call')!;
    expect(gp).toMatchObject({
      calendarId: 'lumen-cal',
      startAt: localStartOfDay(NEXT) + 14 * 3_600_000,
    });
    expect(JSON.stringify(cal.own)).toBe(ownBefore);
    // Only create calls: no update or delete of anything on first move.
    expect(cal.calls.filter((c) => c === 'update' || c === 'delete')).toEqual([]);
  });

  it('does not duplicate copies when run again', async () => {
    const { repos, cal } = await setup();
    await setChoice(repos, 'allowed');
    await buildPlan(repos, DAY, withMode('rest'), cal);
    await buildPlan(repos, DAY, undefined, cal);
    await buildPlan(repos, DAY, undefined, cal);
    expect(cal.lumen.size).toBe(1);
  });

  it('removes only Lumen’s own copy when an item comes back, and keeps her event', async () => {
    const { repos, cal } = await setup();
    await setChoice(repos, 'allowed');
    await buildPlan(repos, DAY, withMode('rest'), cal);
    const items = await repos.planItems.listMovedFrom(DAY);
    const gp = items.find((i) => i.title === 'GP phone call')!;
    await buildPlan(repos, DAY, withPinned(gp.id), cal);
    expect([...cal.lumen.values()].map((e) => e.title)).not.toContain('GP phone call');
    expect(cal.own.map((e) => e.id)).toContain('ev-gp');
    expect(await repos.settings.get(`calendar.copy.${gp.id}`)).toBeNull();
  });

  it('removes the copies when switching back to a heavier mode', async () => {
    const { repos, cal } = await setup();
    await setChoice(repos, 'allowed');
    await buildPlan(repos, DAY, withMode('rest'), cal);
    await buildPlan(repos, DAY, withMode('full'), cal);
    expect(cal.lumen.size).toBe(0);
  });

  it('updates the copy if the plan moves it somewhere else', async () => {
    const { repos, cal } = await setup();
    await setChoice(repos, 'allowed');
    await buildPlan(repos, DAY, withMode('rest'), cal);
    const gp = (await repos.planItems.listMovedFrom(DAY)).find((i) => i.title === 'GP phone call')!;
    // Simulate the stored copy being out of date.
    const key = `calendar.copy.${gp.id}`;
    const cur = JSON.parse((await repos.settings.get(key))!);
    await repos.settings.set(key, JSON.stringify({ ...cur, startAt: 1, endAt: 2 }));
    await buildPlan(repos, DAY, undefined, cal);
    expect(cal.calls).toContain('update');
    expect(cal.lumen.get(cur.eventId)!.startAt).toBe(localStartOfDay(NEXT) + 14 * 3_600_000);
  });

  it('recovers from a damaged copy record by making a fresh copy', async () => {
    const { repos, cal } = await setup();
    await setChoice(repos, 'allowed');
    await buildPlan(repos, DAY, withMode('rest'), cal);
    const gp = (await repos.planItems.listMovedFrom(DAY)).find((i) => i.title === 'GP phone call')!;
    await repos.settings.set(`calendar.copy.${gp.id}`, 'not json');
    await buildPlan(repos, DAY, undefined, cal);
    expect(await repos.settings.get(`calendar.copy.${gp.id}`)).toMatch(/eventId/);
  });
});
