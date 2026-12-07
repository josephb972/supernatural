import { createTestRepos } from './testing/nodeSqlite';

describe('dayPlans.range', () => {
  it('returns plans in an inclusive range, oldest first', async () => {
    const { repos } = await createTestRepos();
    for (const [day, mode, budget] of [
      ['2026-12-03', 'gentle', 8],
      ['2026-12-01', 'rest', 4],
      ['2026-12-09', 'full', 16],
    ] as const) {
      await repos.dayPlans.save({ day, mode, budget, reasoning: 'x' });
    }
    const r = await repos.dayPlans.range('2026-12-01', '2026-12-05');
    expect(r.map((p) => [p.day, p.mode])).toEqual([
      ['2026-12-01', 'rest'],
      ['2026-12-03', 'gentle'],
    ]);
    expect(await repos.dayPlans.range('2027-01-01', '2027-01-02')).toEqual([]);
  });
});
