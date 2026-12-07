import { createTestRepos } from './testing/nodeSqlite';

describe('medicationLog', () => {
  async function setup() {
    const t = await createTestRepos();
    const med = await t.repos.medications.add({
      name: 'Sample medicine',
      dose: null,
      scheduleNote: null,
      prescriber: null,
      active: true,
    });
    return { ...t, med };
  }

  it('records taken and skipped for today, in order', async () => {
    const { repos, med, clock } = await setup();
    const a = await repos.medicationLog.record({
      medicationId: med.id,
      status: 'taken',
      scheduledTime: '08:00',
    });
    clock.set(clock.now() + 3_600_000);
    await repos.medicationLog.record({ medicationId: med.id, status: 'skipped' });
    expect(a).toMatchObject({ status: 'taken', scheduledTime: '08:00', day: '2026-12-06' });
    const list = await repos.medicationLog.listByDay('2026-12-06');
    expect(list.map((e) => e.status)).toEqual(['taken', 'skipped']);
    expect(await repos.medicationLog.listBetween('2026-12-01', '2026-12-05')).toEqual([]);
    expect(await repos.medicationLog.listBetween('2026-12-06', '2026-12-06')).toHaveLength(2);
  });

  it.each([
    [{ status: 'missed' }, /status/i],
    [{ status: 'taken', scheduledTime: '25:00' }, /time is not valid/],
    [{ status: 'taken', scheduledTime: '8:00' }, /time is not valid/],
  ])('rejects bad input %j', async (patch, msg) => {
    const { repos, med } = await setup();
    await expect(
      repos.medicationLog.record({ medicationId: med.id, ...(patch as object) } as never),
    ).rejects.toThrow(msg);
  });

  it('rejects an unknown medication', async () => {
    const { repos } = await setup();
    await expect(
      repos.medicationLog.record({ medicationId: 'nope', status: 'taken' }),
    ).rejects.toThrow(/no longer exists/);
  });

  it('goes with the medication when it is deleted, and round-trips through export/import', async () => {
    const { repos, med } = await setup();
    await repos.medicationLog.record({ medicationId: med.id, status: 'taken' });
    const json = await repos.data.exportJson();
    expect(JSON.parse(json).tables.medication_log).toHaveLength(1);
    await repos.data.eraseAll();
    expect(await repos.medicationLog.listByDay('2026-12-06')).toEqual([]);
    await repos.data.importJson(json);
    expect(await repos.medicationLog.listByDay('2026-12-06')).toHaveLength(1);
    await repos.medications.remove(med.id);
    expect(await repos.medicationLog.listByDay('2026-12-06')).toEqual([]);
  });
});
