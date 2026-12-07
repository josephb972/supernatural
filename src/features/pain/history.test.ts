import type { BodyRegion, PainEntry } from '@/db/models';

import {
  areaTrends,
  bandOf,
  filterChoices,
  filterEntries,
  groupByDay,
  NO_FILTERS,
  rangeTotals,
  regionStrengthOf,
  weekStrip,
} from './history';

let n = 0;
function entry(
  day: string,
  hour: number,
  strength: number,
  over: Partial<PainEntry> = {},
): PainEntry {
  const [y, m, d] = day.split('-').map(Number) as [number, number, number];
  return {
    id: `e${++n}`,
    occurredAt: new Date(y, m - 1, d, hour).getTime(),
    day,
    strength,
    regions: [{ region: 'shoulder_right', strength: null }],
    types: [],
    triggers: [],
    durationKind: null,
    ongoing: false,
    mindState: null,
    note: null,
    ...over,
  };
}
const at = (region: BodyRegion, strength: number | null = null) => [{ region, strength }];

describe('bandOf', () => {
  it.each([
    [0, 'mild'],
    [3, 'mild'],
    [4, 'moderate'],
    [6, 'moderate'],
    [7, 'severe'],
    [10, 'severe'],
  ] as const)('%i is %s', (s, band) => expect(bandOf(s)).toBe(band));
});

describe('regionStrengthOf', () => {
  it('uses the place value, else the entry strength, else null', () => {
    const e = entry('2026-12-06', 9, 7, {
      regions: [
        { region: 'hand_right', strength: 4 },
        { region: 'shoulder_right', strength: null },
      ],
    });
    expect(regionStrengthOf(e, 'hand_right')).toBe(4);
    expect(regionStrengthOf(e, 'shoulder_right')).toBe(7);
    expect(regionStrengthOf(e, 'neck')).toBeNull();
  });
});

describe('groupByDay', () => {
  it('puts the newest day and the newest entry first, with the day worst', () => {
    const groups = groupByDay([
      entry('2026-12-04', 9, 3),
      entry('2026-12-06', 8, 5),
      entry('2026-12-06', 20, 8),
      entry('2026-12-06', 12, 2),
    ]);
    expect(groups.map((g) => g.day)).toEqual(['2026-12-06', '2026-12-04']);
    expect(groups[0]!.entries.map((e) => e.strength)).toEqual([8, 2, 5]);
    expect(groups[0]!.worst).toBe(8);
  });
  it('is empty for no entries and does not mutate its input', () => {
    expect(groupByDay([])).toEqual([]);
    const input = [entry('2026-12-06', 8, 5), entry('2026-12-06', 9, 6)];
    const copy = [...input];
    groupByDay(input);
    expect(input).toEqual(copy);
  });
});

describe('weekStrip', () => {
  it('gives 7 days oldest first; empty days are null, not zero', () => {
    const strip = weekStrip(
      [entry('2026-12-06', 8, 5), entry('2026-12-06', 9, 7), entry('2026-12-04', 9, 2)],
      '2026-12-06',
    );
    expect(strip.map((d) => d.day)[0]).toBe('2026-11-30');
    expect(strip).toHaveLength(7);
    expect(strip[6]).toEqual({ day: '2026-12-06', count: 2, worst: 7 });
    expect(strip[4]).toEqual({ day: '2026-12-04', count: 1, worst: 2 });
    expect(strip[5]).toEqual({ day: '2026-12-05', count: 0, worst: null });
  });
  it('a logged strength of 0 is kept as 0', () => {
    expect(weekStrip([entry('2026-12-06', 8, 0)], '2026-12-06')[6]!.worst).toBe(0);
  });
});

describe('filterEntries', () => {
  const list = [
    entry('2026-12-06', 8, 8, { regions: at('shoulder_right'), types: ['burning'] }),
    entry('2026-12-05', 8, 5, { regions: at('hip_left'), types: ['aching'] }),
    entry('2026-12-04', 8, 8, { regions: [...at('hip_left', 3), ...at('neck')] }),
  ];
  it.each([
    [{}, 3],
    [{ region: 'hip_left' as const }, 2],
    [{ type: 'burning' as const }, 1],
    [{ band: 'severe' as const }, 2],
    // With a place chosen, the band follows that place's own strength (3 = mild).
    [{ region: 'hip_left' as const, band: 'mild' as const }, 1],
    [{ region: 'hip_left' as const, band: 'severe' as const }, 0],
    [{ region: 'foot_left' as const }, 0],
  ])('%j gives %i', (f, count) => {
    expect(filterEntries(list, { ...NO_FILTERS, ...f })).toHaveLength(count);
  });
  it('offers only places and types that exist', () => {
    expect(filterChoices(list)).toEqual({
      regions: ['hip_left', 'neck', 'shoulder_right'],
      types: ['aching', 'burning'],
    });
  });
});

describe('areaTrends', () => {
  const today = '2026-12-14';
  it('summarises the range and compares with the same length before', () => {
    const t = areaTrends(
      [
        // this week (8-14)
        entry('2026-12-14', 9, 8),
        entry('2026-12-12', 9, 6),
        // the week before (1-7)
        entry('2026-12-03', 9, 4),
        entry('2026-12-02', 9, 4),
      ],
      today,
      7,
    );
    expect(t).toHaveLength(1);
    expect(t[0]).toMatchObject({
      region: 'shoulder_right',
      count: 2,
      days: 2,
      average: 7,
      worst: 8,
      lastDay: '2026-12-14',
      direction: 'higher',
      before: 4,
    });
  });
  it.each([
    [5, 5.5, 'similar'],
    [5, 3, 'higher'],
    [5, 6, 'lower'],
  ] as const)('now %i vs before %f is %s', (now, before, dir) => {
    const t = areaTrends([entry('2026-12-14', 9, now), entry('2026-12-03', 9, before)], today, 7);
    expect(t[0]!.direction).toBe(dir);
  });
  it('says new when nothing was logged before, and ignores older data', () => {
    const t = areaTrends([entry('2026-12-14', 9, 5), entry('2026-11-01', 9, 9)], today, 7);
    expect(t[0]).toMatchObject({ direction: 'new', before: null, count: 1 });
  });
  it('uses a place’s own strength and counts every place in an entry', () => {
    const t = areaTrends(
      [entry('2026-12-14', 9, 8, { regions: [...at('hand_right', 4), ...at('shoulder_right')] })],
      today,
      7,
    );
    expect(t.find((x) => x.region === 'hand_right')!.average).toBe(4);
    expect(t.find((x) => x.region === 'shoulder_right')!.average).toBe(8);
  });
  it('orders by most logged, then higher average', () => {
    const t = areaTrends(
      [
        entry('2026-12-14', 9, 3, { regions: at('neck') }),
        entry('2026-12-13', 9, 3, { regions: at('neck') }),
        entry('2026-12-14', 10, 9, { regions: at('hip_left') }),
        entry('2026-12-13', 10, 9, { regions: at('foot_left') }),
        entry('2026-12-13', 11, 5, { regions: at('head') }),
      ],
      today,
      7,
    );
    expect(t.map((x) => x.region)).toEqual(['neck', 'foot_left', 'hip_left', 'head']);
  });
  it('is empty when nothing was logged', () => {
    expect(areaTrends([], today, 7)).toEqual([]);
  });
});

describe('rangeTotals', () => {
  it('counts entries and distinct days', () => {
    expect(
      rangeTotals([
        entry('2026-12-06', 8, 1),
        entry('2026-12-06', 9, 1),
        entry('2026-12-05', 9, 1),
      ]),
    ).toEqual({ entries: 3, days: 2 });
  });
});
