import { contrastRatio, pairsFor, report, schemes } from './contrast';

describe('contrast helper', () => {
  it('matches known WCAG values', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 1);
    expect(contrastRatio('#FFFFFF', '#FFFFFF')).toBeCloseTo(1, 5);
  });
});

describe.each(Object.entries(schemes))('design token contrast: %s', (_scheme, palette) => {
  it.each(pairsFor(palette).map((p) => [p.name, p] as const))('%s', (_name, p) => {
    expect(contrastRatio(p.fg, p.bg)).toBeGreaterThanOrEqual(p.min);
  });

  it('prints a report for the record', () => {
    expect(report(palette)).toContain('PASS');
    expect(report(palette)).not.toContain('FAIL');
  });
});

it('light and evening palettes define exactly the same keys', () => {
  expect(Object.keys(schemes.evening).sort()).toEqual(Object.keys(schemes.light).sort());
});
