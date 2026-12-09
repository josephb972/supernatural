import type { PainEntry, PainEpisode } from '@/db/models';

import { dueForCheck, episodeDays } from './episodes';

const ep = (
  id: string,
  region: PainEpisode['region'],
  startedDay: string,
  endedDay: string | null = null,
): PainEpisode => ({
  id,
  region,
  startedDay,
  endedDay,
});
const entry = (region: PainEpisode['region']): PainEntry => ({
  id: 'e',
  occurredAt: 0,
  day: '2026-12-06',
  strength: 4,
  regions: [{ region, strength: null }],
  types: [],
  triggers: [],
  durationKind: null,
  ongoing: true,
  mindState: null,
  note: null,
});

describe('episodeDays', () => {
  it.each([
    ['same day', '2026-12-06', '2026-12-06', 1],
    ['next day', '2026-12-05', '2026-12-06', 2],
    ['across a month', '2026-11-29', '2026-12-02', 4],
    ['open one counts to today', '2026-12-03', null, 4],
  ])('%s', (_n, start, end, days) => {
    expect(episodeDays({ startedDay: start, endedDay: end }, '2026-12-06')).toBe(days);
  });
});

describe('dueForCheck', () => {
  const today = '2026-12-06';
  const open = [
    ep('a', 'neck', '2026-12-04'),
    ep('b', 'head', '2026-12-06'),
    ep('c', 'jaw', '2026-12-01'),
  ];
  it.each([
    ['asks about open pains that started before today', [], [], ['a', 'c']],
    ['not when already logged today', [entry('neck')], [], ['c']],
    ['not when skipped for today', [], ['c'], ['a']],
  ] as const)('%s', (_n, entries, skipped, ids) => {
    expect(dueForCheck(open, entries, skipped, today).map((e) => e.id)).toEqual(ids);
  });
  it('never asks about a finished pain', () => {
    expect(dueForCheck([ep('x', 'neck', '2026-12-01', '2026-12-03')], [], [], today)).toEqual([]);
  });
});
