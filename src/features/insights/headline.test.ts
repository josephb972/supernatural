import { moodHeadline, painEnergyHeadline } from './headline';
import type { Point } from './series';

const pt = (pain: number | null, energy: number | null, mind: number | null): Point =>
  ({ day: '2026-12-01', pain, energy, mind }) as Point;

describe('chart headlines', () => {
  it.each([
    [[], '7d', 'Nothing logged in this time yet.'],
    [[pt(null, null, null)], '7d', 'Nothing logged in this time yet.'],
    [
      [pt(4, 2, null), pt(8, 3, null), pt(null, null, null)],
      '7d',
      'We noticed pain logged on 2 days, highest 8 of 10, and energy averaging 2.5 of 5.',
    ],
    [[pt(6, null, null)], '90d', 'We noticed pain logged on 1 weeks, highest 6 of 10.'],
    [[pt(null, 4, null)], '30d', 'We noticed energy averaging 4 of 5.'],
  ] as const)('painEnergyHeadline %#', (points, range, expected) => {
    expect(painEnergyHeadline(points as readonly Point[], range)).toBe(expected);
  });

  it.each([
    [[pt(null, null, null)], '7d', 'No mood logged in this time, and that is okay.'],
    [
      [pt(null, null, 2), pt(null, null, 5), pt(null, null, 3)],
      '30d',
      'We noticed mood logged on 3 days, between 2 and 5 out of 5.',
    ],
  ] as const)('moodHeadline %#', (points, range, expected) => {
    expect(moodHeadline(points as readonly Point[], range)).toBe(expected);
  });

  it('never states a cause or a judgement', () => {
    const all = [
      painEnergyHeadline([pt(9, 1, null)], '7d'),
      moodHeadline([pt(null, null, 1)], '7d'),
    ];
    for (const s of all)
      expect(s).not.toMatch(/because|causes|caused|missed|failed|overdue|streak|bad|worse/i);
  });
});
