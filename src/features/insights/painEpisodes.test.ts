import type { PainEntry, PainEpisode } from '@/db/models';

import { summarizePlaces } from './painEpisodes';

const ep = (
  id: string,
  start: string,
  end: string | null,
  region: PainEpisode['region'] = 'neck',
): PainEpisode => ({
  id,
  region,
  startedDay: start,
  endedDay: end,
});
const en = (day: string, strength: number, region: PainEpisode['region'] = 'neck'): PainEntry => ({
  id: day + region,
  occurredAt: 0,
  day,
  strength,
  regions: [{ region, strength: null }],
  types: [],
  triggers: [],
  durationKind: null,
  ongoing: true,
  mindState: null,
  note: null,
});

const TODAY = '2026-12-10';

describe('summarizePlaces', () => {
  it('is empty with nothing logged', () => {
    expect(summarizePlaces([], [], TODAY)).toEqual([]);
  });

  it('counts days inclusively and takes the strongest entry of each day', () => {
    const [p] = summarizePlaces(
      [ep('a', '2026-12-01', '2026-12-03')],
      [en('2026-12-01', 4), en('2026-12-01', 6), en('2026-12-02', 5), en('2026-12-03', 2)],
      TODAY,
    );
    expect(p!.episodes[0]).toMatchObject({ days: 3, peak: 6 });
    expect(p!.episodes[0]!.daily).toEqual([
      { day: '2026-12-01', strength: 6 },
      { day: '2026-12-02', strength: 5 },
      { day: '2026-12-03', strength: 2 },
    ]);
  });

  it('an open episode counts up to today and is reported as open', () => {
    const [p] = summarizePlaces([ep('a', '2026-12-08', null)], [en('2026-12-08', 3)], TODAY);
    expect(p!.open).toMatchObject({ days: 3 });
    expect(p!.usualDays).toBeNull();
  });

  it('usual length is the median of finished episodes; longest includes open ones', () => {
    const [p] = summarizePlaces(
      [
        ep('a', '2026-11-01', '2026-11-01'),
        ep('b', '2026-11-10', '2026-11-12'),
        ep('c', '2026-11-20', '2026-11-30'),
        ep('d', '2026-12-05', null),
      ],
      [],
      TODAY,
    );
    expect(p).toMatchObject({ usualDays: 3, longestDays: 11 });
    expect(p!.episodes.map((e) => e.id)).toEqual(['d', 'c', 'b', 'a']);
  });

  it('does not invent strengths for days with no log, and ignores other places', () => {
    const [p] = summarizePlaces(
      [ep('a', '2026-12-01', '2026-12-04')],
      [en('2026-12-01', 5), en('2026-12-03', 5, 'head')],
      TODAY,
    );
    expect(p!.episodes[0]!.daily).toHaveLength(1);
    expect(p!.episodes[0]!.days).toBe(4);
  });

  it('orders places by number of episodes, then strongest', () => {
    const r = summarizePlaces(
      [
        ep('a', '2026-12-01', '2026-12-01', 'head'),
        ep('b', '2026-12-01', '2026-12-01'),
        ep('c', '2026-12-05', '2026-12-05'),
      ],
      [en('2026-12-01', 9, 'head')],
      TODAY,
    );
    expect(r.map((x) => x.region)).toEqual(['neck', 'head']);
  });
});
