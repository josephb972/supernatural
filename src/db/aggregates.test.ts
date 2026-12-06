import { SEED_TODAY, seedSample } from './testing/seed';
import { createTestRepos } from './testing/nodeSqlite';

describe('daily aggregates', () => {
  it('combines pain and check-in data per day, oldest first', async () => {
    const { repos } = await createTestRepos();
    await seedSample(repos);
    const rows = await repos.stats.lastDays(SEED_TODAY, 7);
    expect(rows.map((r) => r.day)).toEqual([
      '2026-12-01',
      '2026-12-02',
      '2026-12-03',
      '2026-12-04',
      '2026-12-05',
      '2026-12-06',
    ]);
    expect(rows[1]).toEqual({
      day: '2026-12-02',
      painCount: 2,
      painMax: 7,
      painAvg: 5.5,
      energy: 2,
      body: 1,
      mind: 3,
      sleepHours: 4.5,
    });
    // A day with a check-in but no pain keeps painCount 0 and null pain values (never "0 pain").
    expect(rows[0]).toMatchObject({
      day: '2026-12-01',
      painCount: 0,
      painMax: null,
      painAvg: null,
      energy: 3,
    });
  });

  it('includes days with pain but no check-in', async () => {
    const { repos } = await createTestRepos();
    await repos.painEntries.create({
      occurredAt: new Date(2026, 11, 3, 9).getTime(),
      strength: 5,
      regions: [{ region: 'head', strength: null }],
    });
    expect(await repos.stats.dailyAggregates('2026-12-01', '2026-12-07')).toEqual([
      {
        day: '2026-12-03',
        painCount: 1,
        painMax: 5,
        painAvg: 5,
        energy: null,
        body: null,
        mind: null,
        sleepHours: null,
      },
    ]);
  });

  it('respects the 30-day window and returns an empty list when there is no data', async () => {
    const { repos } = await createTestRepos();
    expect(await repos.stats.lastDays(SEED_TODAY, 30)).toEqual([]);
    await seedSample(repos);
    expect(await repos.stats.lastDays(SEED_TODAY, 30)).toHaveLength(6);
    expect(await repos.stats.lastDays(SEED_TODAY, 2)).toHaveLength(2);
    expect(await repos.stats.lastDays('2026-12-01', 1)).toHaveLength(1);
  });
});
