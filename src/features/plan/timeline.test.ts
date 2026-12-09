import type { PlannedItem } from './engine';
import { nowPosition } from './timeline';

const at = (start: number | null, end: number | null = null): PlannedItem =>
  ({ id: String(start), startAt: start, endAt: end }) as PlannedItem;

describe('nowPosition', () => {
  it.each([
    ['no steps', [], 500, 0],
    ['everything still ahead', [at(1000, 1100), at(2000)], 500, 0],
    ['first step is over', [at(100, 200), at(1000, 1100)], 500, 1],
    ['all steps are over', [at(100, 200), at(300)], 500, 2],
    ['a step in progress is not over', [at(100, 900), at(1000)], 500, 0],
    ['untimed steps never count as over', [at(null), at(100, 200)], 500, 0],
    ['stops at the first step that is not over', [at(100, 200), at(1000), at(150, 160)], 500, 1],
    ['uses the start when there is no end', [at(100), at(900)], 500, 1],
  ] as const)('%s', (_n, items, now, expected) => {
    expect(nowPosition(items as unknown as PlannedItem[], now)).toBe(expected);
  });
});
