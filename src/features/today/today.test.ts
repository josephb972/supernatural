import { createTestRepos } from '@/db/testing/nodeSqlite';
import { loadDone, setDone } from '@/features/plan/done';
import type { PlannedItem } from '@/features/plan/engine';

import { greetingFor } from './greeting';
import { nextUp } from './nextUp';

const item = (id: string, startAt: number | null, endAt: number | null = null): PlannedItem => ({
  id,
  title: id,
  kind: 'task',
  demand: 'attention',
  essential: false,
  status: 'kept',
  costPoints: 1,
  originalCost: 1,
  day: '2026-12-06',
  startAt,
  endAt,
  synthetic: false,
  note: null,
});

describe('greetingFor', () => {
  it.each([
    [0, 'Hello'],
    [4, 'Hello'],
    [5, 'Good morning'],
    [11, 'Good morning'],
    [12, 'Good afternoon'],
    [16, 'Good afternoon'],
    [17, 'Good evening'],
    [21, 'Good evening'],
    [22, 'Hello'],
    [23, 'Hello'],
  ])('hour %i says %s', (h, text) => expect(greetingFor(h)).toBe(text));
});

describe('nextUp', () => {
  const NOW = 1000;
  it.each([
    ['no items', [], [], null, false, 0],
    ['first step not yet over', [item('a', 2000, 3000), item('b', 4000, 5000)], [], 'a', false, 2],
    ['skips a done step', [item('a', 2000, 3000), item('b', 4000, 5000)], ['a'], 'b', false, 1],
    [
      'skips a step already over, never says late',
      [item('a', 100, 200), item('b', 2000, 3000)],
      [],
      'b',
      false,
      2,
    ],
    [
      'all earlier steps open: shows the first open one',
      [item('a', 100, 200), item('b', 300, 400)],
      [],
      'a',
      false,
      2,
    ],
    ['untimed step counts as still ahead', [item('a', null)], [], 'a', false, 1],
    ['all done', [item('a', 2000), item('b', 3000)], ['a', 'b'], null, true, 0],
  ] as const)('%s', (_n, items, done, expectedId, allDone, remaining) => {
    const r = nextUp(items, new Set(done), NOW);
    expect(r.item?.id ?? null).toBe(expectedId);
    expect(r.allDone).toBe(allDone);
    expect(r.remaining).toBe(remaining);
  });
});

describe('done steps (device-local)', () => {
  it('marks and unmarks, per day, and cleans up when empty', async () => {
    const { repos } = await createTestRepos();
    expect((await loadDone(repos, '2026-12-06')).size).toBe(0);
    await setDone(repos, '2026-12-06', 'a', true);
    await setDone(repos, '2026-12-06', 'b', true);
    expect([...(await loadDone(repos, '2026-12-06'))].sort()).toEqual(['a', 'b']);
    expect((await loadDone(repos, '2026-12-07')).size).toBe(0);
    await setDone(repos, '2026-12-06', 'a', false);
    await setDone(repos, '2026-12-06', 'b', false);
    expect(await repos.settings.get('plan.done.2026-12-06')).toBeNull();
  });

  it('survives a damaged setting', async () => {
    const { repos } = await createTestRepos();
    await repos.settings.set('plan.done.2026-12-06', '{not json');
    expect((await loadDone(repos, '2026-12-06')).size).toBe(0);
  });
});
