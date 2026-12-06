import { createTestRepos } from '@/db/testing/nodeSqlite';
import { localStartOfDay } from '@/lib/dates';

import { buildPlan, withLightenFrom, withMode, withPinned } from './service';
import { loadChoices } from './state';

const DAY = '2026-12-06';
const NEXT = '2026-12-07';
const at = (h: number, m = 0) => localStartOfDay(DAY) + (h * 60 + m) * 60_000;

async function setup(energy: 1 | 2 | 3 | 4 | 5 = 3) {
  const { repos } = await createTestRepos();
  await repos.checkIns.save({ day: DAY, energy, body: 3, mind: 3, sleepHours: null, notes: null });
  const med = await repos.planItems.create({
    title: 'Medication',
    kind: 'medication',
    day: DAY,
    costPoints: 1,
    startAt: at(9),
    endAt: at(9, 10),
    essential: true,
  });
  const physio = await repos.planItems.create({
    title: 'Physio call',
    kind: 'event',
    day: DAY,
    costPoints: 5,
    startAt: at(14),
    endAt: at(15),
  });
  const admin = await repos.planItems.create({
    title: 'Admin',
    kind: 'task',
    day: DAY,
    costPoints: 4,
    startAt: at(16),
    endAt: at(17),
  });
  return { repos, med, physio, admin };
}

const allItemIds = async (repos: Awaited<ReturnType<typeof createTestRepos>>['repos']) =>
  [
    ...(await repos.planItems.listByDay(DAY)),
    ...(await repos.planItems.listByDay(NEXT)),
    ...(await repos.planItems.listBacklog()),
  ]
    .map((i) => i.id)
    .sort();

describe('buildPlan', () => {
  it('asks for a check-in first', async () => {
    const { repos } = await createTestRepos();
    expect(await buildPlan(repos, DAY)).toEqual({ kind: 'no-checkin' });
  });

  it('keeps everything on a Steady day and saves the day plan', async () => {
    const { repos } = await setup(3);
    const b = await buildPlan(repos, DAY);
    expect(b.kind).toBe('plan');
    if (b.kind !== 'plan') return;
    expect(b.result.mode).toBe('steady');
    expect(b.result.moved).toHaveLength(0);
    expect(await repos.dayPlans.get(DAY)).toMatchObject({ mode: 'steady', budget: 12 });
  });

  it('moves and shortens in Rest, remembers where items came from, and loses nothing', async () => {
    const { repos, physio, admin } = await setup(3);
    const before = await allItemIds(repos);
    await buildPlan(repos, DAY, withMode('rest'));
    const p = (await repos.planItems.get(physio.id))!;
    expect(p).toMatchObject({ status: 'moved', day: NEXT, originDay: DAY, originStartAt: at(14) });
    const a = (await repos.planItems.get(admin.id))!;
    expect(a).toMatchObject({ status: 'shortened', day: DAY, originEndAt: at(17) });
    expect(await allItemIds(repos)).toEqual(before);
    expect((await repos.planItems.listMovedFrom(DAY)).map((i) => i.id)).toEqual([physio.id]);
  });

  it('is idempotent: running it again changes nothing', async () => {
    const { repos, physio } = await setup(3);
    await buildPlan(repos, DAY, withMode('rest'));
    const first = await repos.planItems.get(physio.id);
    await buildPlan(repos, DAY);
    await buildPlan(repos, DAY);
    expect(await repos.planItems.get(physio.id)).toEqual(first);
  });

  it('switching back to a heavier mode puts items back as they were', async () => {
    const { repos, physio, admin } = await setup(3);
    const orig = [await repos.planItems.get(physio.id), await repos.planItems.get(admin.id)];
    await buildPlan(repos, DAY, withMode('rest'));
    await buildPlan(repos, DAY, withMode('steady'));
    expect([await repos.planItems.get(physio.id), await repos.planItems.get(admin.id)]).toEqual(
      orig.map((o) => ({ ...o })),
    );
  });

  it('a pinned item (after undo) stays on today even in Rest', async () => {
    const { repos, physio } = await setup(3);
    await buildPlan(repos, DAY, withMode('rest'));
    const b = await buildPlan(repos, DAY, withPinned(physio.id));
    expect(await repos.planItems.get(physio.id)).toMatchObject({
      day: DAY,
      status: 'kept',
      originDay: null,
    });
    expect(b.kind === 'plan' && b.result.overBudgetByEssentials).toBe(true);
    // Pinning twice does not duplicate.
    await buildPlan(repos, DAY, withPinned(physio.id));
    expect((await loadChoices(repos, DAY)).pinned).toEqual([physio.id]);
  });

  it('lightening re-plans only the rest of today and remembers the choice', async () => {
    const { repos, med } = await setup(3);
    const b = await buildPlan(repos, DAY, withLightenFrom('gentle', at(12)));
    expect(b.kind === 'plan' && b.result.mode).toBe('gentle');
    expect(await loadChoices(repos, DAY)).toMatchObject({ override: 'gentle', from: at(12) });
    // The morning item is untouched.
    expect(await repos.planItems.get(med.id)).toMatchObject({
      day: DAY,
      status: 'kept',
      startAt: at(9),
    });
    // A later load keeps the same plan.
    const again = await buildPlan(repos, DAY);
    expect(again.kind === 'plan' && again.result.mode).toBe('gentle');
  });

  it('picking a mode clears an earlier lighten-from', async () => {
    const { repos } = await setup(3);
    await buildPlan(repos, DAY, withLightenFrom('gentle', at(12)));
    await buildPlan(repos, DAY, withMode('steady'));
    expect(await loadChoices(repos, DAY)).toMatchObject({ override: 'steady', from: null });
  });

  it('uses yesterday’s severe pain and recent sleep', async () => {
    const { repos } = await setup(4);
    await repos.painEntries.create({
      occurredAt: new Date(2026, 11, 5, 10).getTime(),
      strength: 8,
      regions: [{ region: 'neck', strength: null }],
    });
    await repos.checkIns.save({
      day: '2026-12-05',
      energy: 3,
      body: 3,
      mind: 3,
      sleepHours: 4,
      notes: null,
    });
    const b = await buildPlan(repos, DAY);
    expect(b.kind === 'plan' && b.result.mode).toBe('steady'); // good lowered one step
    expect(b.kind === 'plan' && b.result.why).toContain('pain reached 8/10 yesterday');
  });

  it('survives damaged saved choices', async () => {
    const { repos } = await setup(3);
    await repos.settings.set(`plan.pinned.${DAY}`, '{not json');
    await repos.settings.set(`plan.override.${DAY}`, 'turbo');
    await repos.settings.set(`plan.from.${DAY}`, 'soon');
    expect(await loadChoices(repos, DAY)).toEqual({ override: null, from: null, pinned: [] });
    await repos.settings.set(`plan.pinned.${DAY}`, '"nope"');
    expect((await loadChoices(repos, DAY)).pinned).toEqual([]);
  });
});
