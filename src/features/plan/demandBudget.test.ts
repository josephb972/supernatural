import type { Scale5 } from '@/db/models';

import { splitBudget, usageByDemand } from './demandBudget';

const SCALE: Scale5[] = [1, 2, 3, 4, 5];

describe('splitBudget', () => {
  it('always adds up to the budget and never goes negative', () => {
    for (const budget of [4, 8, 12, 14, 16])
      for (const body of SCALE)
        for (const mind of SCALE) {
          const p = splitBudget(budget, body, mind);
          expect(p.physical + p.attention + p.emotional).toBe(budget);
          expect(Math.min(p.physical, p.attention, p.emotional)).toBeGreaterThanOrEqual(0);
        }
  });

  it('gives an even split when body and mind feel the same', () => {
    expect(splitBudget(12, 3, 3)).toEqual({ physical: 4, attention: 4, emotional: 4 });
  });

  it('shifts points from physical to attention and emotion when the body hurts but the mind is clear', () => {
    const p = splitBudget(12, 2, 5);
    expect(p.physical).toBeLessThan(p.attention);
    expect(p.physical).toBeLessThan(splitBudget(12, 3, 3).physical);
    expect(p.attention).toBeGreaterThan(splitBudget(12, 3, 3).attention);
    expect(p.emotional).toBeGreaterThan(splitBudget(12, 3, 3).emotional);
  });

  it('does the reverse when the body is fine but the mind is heavy', () => {
    const p = splitBudget(12, 5, 1);
    expect(p.physical).toBeGreaterThan(p.attention);
  });
});

describe('usageByDemand', () => {
  it('counts points per kind, ignores rest, and reports how far over a pool is', () => {
    const use = usageByDemand(
      [
        { demand: 'physical', costPoints: 3 },
        { demand: 'physical', costPoints: 2 },
        { demand: 'attention', costPoints: 1 },
        { demand: 'rest', costPoints: 0 },
      ],
      { physical: 4, attention: 4, emotional: 4 },
    );
    expect(use).toEqual([
      { demand: 'physical', used: 5, pool: 4, over: 1 },
      { demand: 'attention', used: 1, pool: 4, over: 0 },
      { demand: 'emotional', used: 0, pool: 4, over: 0 },
    ]);
  });
});
