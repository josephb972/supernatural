import type { CheckIn, PainEntry } from '@/db/models';

import { breathingPhase, formatCountdown, isHardDay, shouldOfferFlare } from './rules';

const ci = (day: string, energy: CheckIn['energy']): CheckIn => ({
  day,
  energy,
  body: 3,
  mind: 3,
  sleepHours: null,
  notes: null,
});
const pain = (day: string, strength: number): PainEntry => ({
  id: `${day}-${strength}`,
  occurredAt: 0,
  day,
  strength,
  regions: [{ region: 'neck', strength: null }],
  types: [],
  triggers: [],
  durationKind: null,
  ongoing: false,
  mindState: null,
  note: null,
});
const T = '2026-12-06';
const Y = '2026-12-05';
const D2 = '2026-12-04';

describe('isHardDay', () => {
  it.each([
    ['pain 8', [], [pain(T, 8)], true],
    ['pain 10', [], [pain(T, 10)], true],
    ['pain 7', [], [pain(T, 7)], false],
    ['energy 1', [ci(T, 1)], [], true],
    ['energy 2', [ci(T, 2)], [], false],
    ['nothing logged', [], [], false],
    ['worst of several', [], [pain(T, 3), pain(T, 9)], true],
  ] as [string, CheckIn[], PainEntry[], boolean][])('%s -> %s', (_n, c, p, expected) => {
    expect(isHardDay(T, c, p)).toBe(expected);
  });
});

describe('shouldOfferFlare', () => {
  it.each([
    ['today and yesterday both pain 8+', [], [pain(T, 8), pain(Y, 9)], true],
    ['today and yesterday both energy 1', [ci(T, 1), ci(Y, 1)], [], true],
    ['mixed: pain yesterday, energy 1 today', [ci(T, 1)], [pain(Y, 8)], true],
    ['yesterday and the day before (nothing yet today)', [ci(D2, 1), ci(Y, 1)], [], true],
    ['only one hard day', [], [pain(Y, 9)], false],
    ['two hard days but not in a row', [], [pain(T, 9), pain(D2, 9)], false],
    ['hard days a week ago', [], [pain(T, 2)], false],
    ['pain 7 both days', [], [pain(T, 7), pain(Y, 7)], false],
  ] as [string, CheckIn[], PainEntry[], boolean][])('%s -> %s', (_n, c, p, expected) => {
    expect(shouldOfferFlare(T, c, p)).toBe(expected);
  });
});

describe('breathing and timer helpers', () => {
  it.each([
    [0, 'Breathe in', 4, 0],
    [3.9, 'Breathe in', 1, 0],
    [4, 'Breathe out', 6, 0],
    [9, 'Breathe out', 1, 0],
    [10, 'Breathe in', 4, 1],
    [25, 'Breathe out', 5, 2],
    [-3, 'Breathe in', 4, 0],
  ])('%is -> %s with %i left (cycle %i)', (t, label, remaining, cycles) => {
    expect(breathingPhase(t)).toEqual({ label, remaining, cycles });
  });

  it.each([
    [600_000, '10:00'],
    [59_001, '1:00'],
    [59_000, '0:59'],
    [1, '0:01'],
    [0, '0:00'],
    [-500, '0:00'],
  ])('%i ms -> %s', (ms, text) => {
    expect(formatCountdown(ms)).toBe(text);
  });
});
