import { addDays, formatDayLong, isDayString, lastDaysRange, localDay } from './dates';

describe('dates', () => {
  it('formats the local calendar day of an instant', () => {
    expect(localDay(new Date(2026, 11, 6, 23, 59).getTime())).toBe('2026-12-06');
    expect(localDay(new Date(2026, 0, 1, 0, 0).getTime())).toBe('2026-01-01');
  });

  it.each([
    ['2026-12-06', true],
    ['2024-02-29', true],
    ['2026-02-29', false],
    ['2026-13-01', false],
    ['2026-1-1', false],
    ['not a day', false],
  ])('isDayString(%s) is %s', (v, ok) => {
    expect(isDayString(v)).toBe(ok);
  });

  it('rejects non-strings', () => {
    expect(isDayString(20261206)).toBe(false);
  });

  it.each([
    ['2026-12-06', 1, '2026-12-07'],
    ['2026-12-31', 1, '2027-01-01'],
    ['2026-03-01', -1, '2026-02-28'],
    ['2024-03-01', -1, '2024-02-29'],
    ['2026-12-06', 0, '2026-12-06'],
  ])('addDays(%s, %i) = %s', (d, n, expected) => {
    expect(addDays(d, n)).toBe(expected);
  });

  it('builds inclusive last-N-day ranges', () => {
    expect(lastDaysRange('2026-12-06', 7)).toEqual({ from: '2026-11-30', to: '2026-12-06' });
    expect(lastDaysRange('2026-12-06', 1)).toEqual({ from: '2026-12-06', to: '2026-12-06' });
  });
});

describe('formatDayLong', () => {
  it.each([
    ['2026-12-06', 'Sunday 6 December'],
    ['2026-01-01', 'Thursday 1 January'],
    ['2028-02-29', 'Tuesday 29 February'],
  ])('%s -> %s', (day, text) => {
    expect(formatDayLong(day)).toBe(text);
  });
});
