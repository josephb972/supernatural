import type { PainEntry } from '@/db/models';

import { groupPainByRegion } from './painByRegion';

const entry = (p: Partial<PainEntry> & { id: string }): PainEntry => ({
  occurredAt: 1000,
  day: '2026-01-01',
  strength: 5,
  regions: [{ region: 'neck', strength: null }],
  types: [],
  triggers: [],
  durationKind: null,
  ongoing: false,
  mindState: null,
  note: null,
  ...p,
});

describe('groupPainByRegion', () => {
  it('returns nothing for no entries', () => {
    expect(groupPainByRegion([])).toEqual([]);
  });

  it('counts a multi-region entry once in each region, using per-region strength when set', () => {
    const r = groupPainByRegion([
      entry({
        id: 'a',
        strength: 6,
        regions: [
          { region: 'neck', strength: null },
          { region: 'head', strength: 3 },
        ],
      }),
    ]);
    expect(r.map((x) => [x.region, x.max])).toEqual([
      ['neck', 6],
      ['head', 3],
    ]);
  });

  it('orders most often logged first', () => {
    const r = groupPainByRegion([
      entry({ id: '1', regions: [{ region: 'lower_back', strength: null }] }),
      entry({ id: '2', regions: [{ region: 'lower_back', strength: null }] }),
      entry({ id: '3', strength: 9 }),
    ]);
    expect(r.map((x) => x.region)).toEqual(['lower_back', 'neck']);
  });

  it('works out average, max, ongoing and newest-first events', () => {
    const [s] = groupPainByRegion([
      entry({ id: 'old', occurredAt: 1, strength: 2 }),
      entry({ id: 'new', occurredAt: 9, strength: 7, ongoing: true }),
    ]);
    expect(s).toMatchObject({ count: 2, average: 4.5, max: 7, ongoingCount: 1, lastAt: 9 });
    expect(s!.events.map((e) => e.id)).toEqual(['new', 'old']);
  });

  it.each([
    [['all_day', 'an_hour', 'all_day'], 'all_day'],
    [['an_hour', 'all_day'], 'all_day'], // tie goes to the longer one
    [[null, null], null],
  ] as const)('typical duration of %j is %s', (kinds, expected) => {
    const [s] = groupPainByRegion(kinds.map((k, i) => entry({ id: String(i), durationKind: k })));
    expect(s!.typicalDuration).toBe(expected);
  });
});
