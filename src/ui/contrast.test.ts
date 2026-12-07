import { contrastRatio, pairs, report } from './contrast';

describe('contrast helper', () => {
  it('matches known WCAG values', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 1);
    expect(contrastRatio('#FFFFFF', '#FFFFFF')).toBeCloseTo(1, 5);
  });
});

describe('design token contrast', () => {
  it.each(pairs.map((p) => [p.name, p] as const))('%s', (_name, p) => {
    expect(contrastRatio(p.fg, p.bg)).toBeGreaterThanOrEqual(p.min);
  });

  it('prints a report for the record', () => {
    expect(report()).toContain('PASS');
    expect(report()).not.toContain('FAIL');
  });
});
