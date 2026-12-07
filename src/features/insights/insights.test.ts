import type { DailyAggregate, DayMode, DayPlan, PainEntry } from '@/db/models';
import { addDays } from '@/lib/dates';

import { computeInsights, MIN_POINTS } from './rules';
import { buildSeries, describeSeries } from './series';

const D0 = '2026-11-01';
const day = (n: number) => addDays(D0, n);

function agg(n: number, o: Partial<DailyAggregate> = {}): DailyAggregate {
  return {
    day: day(n),
    painCount: o.painMax == null ? 0 : 1,
    painMax: null,
    painAvg: null,
    energy: 3,
    body: 3,
    mind: 3,
    sleepHours: null,
    ...o,
  };
}

const entry = (n: number, hour: number, id = `p${n}-${hour}`): PainEntry => ({
  id,
  occurredAt: new Date(2026, 10, 1 + n, hour, 15).getTime(),
  day: day(n),
  strength: 5,
  regions: [{ region: 'neck', strength: null }],
  types: [],
  triggers: [],
  durationKind: null,
  ongoing: false,
  mindState: null,
  note: null,
});

const plan = (n: number, mode: DayMode): DayPlan => ({
  day: day(n),
  mode,
  budget: 8,
  reasoning: '',
});
const run = (o: Partial<Parameters<typeof computeInsights>[0]>) =>
  computeInsights({ aggregates: [], pain: [], plans: [], ...o });

describe('short sleep → pain', () => {
  const nights = (spec: [number, number][]) =>
    spec.map(([sleep, pain], i) => agg(i, { sleepHours: sleep, painMax: pain }));

  it('notices short nights followed by pain 6+', () => {
    const [i] = run({
      aggregates: nights([
        [4, 7],
        [4.5, 8],
        [7, 3],
        [8, 2],
        [7, 4],
        [3, 6],
      ]),
    });
    expect(i).toMatchObject({ id: 'short-sleep', dataPoints: 6, days: [day(0), day(1), day(5)] });
    expect(i!.body).toContain('pain was 6 or higher on 3 of 3 days');
    expect(i!.body).toContain('After other nights it was 0 of 3');
  });

  it.each([
    [
      'too few data points',
      [
        [4, 7],
        [4, 8],
        [7, 3],
        [8, 2],
      ],
    ],
    [
      'only one short night',
      [
        [4, 7],
        [7, 8],
        [7, 3],
        [8, 2],
        [7, 4],
      ],
    ],
    [
      'short nights without high pain',
      [
        [4, 2],
        [4, 3],
        [7, 3],
        [8, 2],
        [7, 4],
      ],
    ],
    [
      'high pain on fewer than 60% of short nights',
      [
        [4, 7],
        [4, 2],
        [4, 3],
        [7, 3],
        [8, 2],
      ],
    ],
  ] as [string, [number, number][]][])('says nothing: %s', (_n, spec) => {
    expect(run({ aggregates: nights(spec) })).toEqual([]);
  });

  it('ignores days where sleep or pain was not logged (no data is not no pain)', () => {
    const aggs = [
      ...nights([
        [4, 7],
        [4, 8],
        [7, 3],
        [8, 2],
      ]),
      agg(4, { sleepHours: null, painMax: 9 }),
      agg(5, { sleepHours: 3, painMax: null }),
    ];
    expect(run({ aggregates: aggs })).toEqual([]);
  });

  it('needs exactly 5 points: the 5th switches it on', () => {
    expect(MIN_POINTS).toBe(5);
    expect(
      run({
        aggregates: nights([
          [4, 7],
          [4, 8],
          [7, 3],
          [8, 2],
          [7, 4],
        ]),
      }),
    ).toHaveLength(1);
  });
});

describe('pain time of day', () => {
  it('notices when most entries are in one 3 hour window', () => {
    const pain = [14, 15, 16, 14, 9, 22].map((h, i) => entry(i, h));
    const [i] = run({ pain });
    expect(i).toMatchObject({ id: 'pain-time' });
    expect(i!.title).toBe('Pain is often logged around 15:00');
    expect(i!.body).toContain('4 of your 6 pain entries');
    expect(i!.body).toContain('14:00 and 17:00');
    expect(i!.days).toHaveLength(4);
  });

  it('works across midnight', () => {
    const pain = [23, 0, 1, 23, 0, 12].map((h, i) => entry(i, h));
    expect(run({ pain })[0]!.body).toContain('23:00 and 02:00');
  });

  it('stays quiet when entries are spread out or too few', () => {
    expect(run({ pain: [6, 10, 14, 18, 22, 2].map((h, i) => entry(i, h)) })).toEqual([]);
    expect(run({ pain: [14, 15, 16, 14].map((h, i) => entry(i, h)) })).toEqual([]);
  });
});

describe('heavy plan days → next-day mind', () => {
  const mk = (heavyMind: number, lightMind: number) => {
    // days 0..5 are plans; mind on the following day.
    const modes: DayMode[] = ['full', 'good', 'gentle', 'rest', 'steady', 'full'];
    const plans = modes.map((m, i) => plan(i, m));
    const aggs = modes.map((m, i) =>
      agg(i + 1, { mind: (m === 'full' || m === 'good' ? heavyMind : lightMind) as 1 }),
    );
    return { plans, aggregates: aggs };
  };

  it('notices a lower mind score after Good or Full plans', () => {
    const [i] = run(mk(2, 4));
    expect(i).toMatchObject({ id: 'heavy-days', dataPoints: 6 });
    expect(i!.body).toContain('averaged 2 (1 is heaviest)');
    expect(i!.body).toContain('averaged 4');
    expect(i!.body).not.toMatch(/because|causes|due to/i);
  });

  it('says nothing when the difference is small or absent', () => {
    expect(run(mk(3, 3))).toEqual([]);
    expect(run(mk(3, 3.4 as 3))).toEqual([]);
  });

  it('needs at least 2 heavy and 2 other days and 5 points', () => {
    const m = mk(2, 4);
    expect(run({ ...m, plans: m.plans.slice(0, 4) })).toEqual([]);
    expect(run({ ...m, plans: m.plans.filter((p) => !['full', 'good'].includes(p.mode)) })).toEqual(
      [],
    );
  });

  it('skips plan days whose next day has no mind score', () => {
    const m = mk(2, 4);
    expect(run({ ...m, aggregates: m.aggregates.slice(0, 3) })).toEqual([]);
  });
});

describe('wording', () => {
  it('never makes causal or medical claims', () => {
    const text = JSON.stringify(
      run({
        aggregates: [
          [4, 7],
          [4, 8],
          [3, 6],
          [8, 2],
          [7, 4],
        ].map(([s, p], i) => agg(i, { sleepHours: s, painMax: p })),
        pain: [14, 15, 16, 14, 9, 22].map((h, i) => entry(i, h)),
      }),
    );
    expect(text).not.toMatch(/because|causes|diagnos|disease|treatment|you should|missed|failed/i);
  });
});

describe('series', () => {
  const aggs = [agg(0, { painMax: 4, energy: 2 }), agg(2, { painMax: 8, energy: 4 })];

  it('7 days: one point per day, gaps stay null, weekday letters', () => {
    const s = buildSeries(aggs, day(6), '7d');
    expect(s).toHaveLength(7);
    expect(s[0]).toMatchObject({ day: day(0), label: 'S', pain: 4, energy: 2 });
    expect(s[1]).toMatchObject({ pain: null, energy: null, mind: null });
    expect(s[2]).toMatchObject({ pain: 8, energy: 4 });
  });

  it('30 days: one per day with day-of-month labels', () => {
    const s = buildSeries(aggs, day(29), '30d');
    expect(s).toHaveLength(30);
    expect(s[0]!.label).toBe('1');
  });

  it('3 months: weekly buckets that average only logged days', () => {
    const s = buildSeries(aggs, day(89), '90d');
    expect(s).toHaveLength(13);
    expect(s[0]).toMatchObject({ day: day(0), pain: 6, energy: 3, days: 6 });
    expect(s[12]!.pain).toBeNull();
    expect(s.reduce((a, p) => a + p.days, 0)).toBe(90);
  });

  it('describes the data for screen readers, and the empty case', () => {
    const s = buildSeries(aggs, day(6), '7d');
    expect(describeSeries(s, '7d')).toBe(
      `Pain: logged on 2 days, highest 8 on ${day(2)}, average 6. Energy: logged on 2 days, average 3 out of 5.`,
    );
    expect(describeSeries(buildSeries([], day(6), '7d'), '7d')).toBe(
      'Nothing logged in this time yet.',
    );
    expect(describeSeries(buildSeries(aggs, day(89), '90d'), '90d')).toContain('weeks');
  });
});
