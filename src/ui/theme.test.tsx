import { render, screen } from '@testing-library/react-native';
import { AccessibilityInfo, Text as RNText } from 'react-native';

import { FadeIn, useReducedMotion } from './motion';
import { resolveScheme, ThemeProvider, useTheme } from './theme';
import { colors, eveningColors } from './tokens';

function Probe() {
  const { scheme, colors: c } = useTheme();
  return (
    <RNText>
      {scheme}:{c.background}
    </RNText>
  );
}

describe('theme', () => {
  it('falls back to light without a provider', async () => {
    await render(<Probe />);
    expect(screen.getByText(`light:${colors.background}`)).toBeTruthy();
  });

  it('uses the evening palette when asked', async () => {
    await render(
      <ThemeProvider mode="evening">
        <Probe />
      </ThemeProvider>,
    );
    expect(screen.getByText(`evening:${eveningColors.background}`)).toBeTruthy();
  });

  it.each([
    ['system', 'dark', 'evening'],
    ['system', 'light', 'light'],
    ['system', null, 'light'],
    ['light', 'dark', 'light'],
    ['evening', 'light', 'evening'],
  ] as const)('mode %s with the phone on %s resolves to %s', (mode, system, expected) => {
    expect(resolveScheme(mode, system)).toBe(expected);
  });

  it('evening is warm charcoal, never pure black', () => {
    expect(eveningColors.background).not.toBe('#000000');
  });
});

describe('motion', () => {
  function Reduced() {
    return <RNText>{useReducedMotion() ? 'reduced' : 'full'}</RNText>;
  }

  it('reports the system reduce-motion setting', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    await render(<Reduced />);
    expect(await screen.findByText('reduced')).toBeTruthy();
  });

  it('shows FadeIn children straight away under reduced motion', async () => {
    jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(true);
    await render(
      <FadeIn>
        <RNText>Hello</RNText>
      </FadeIn>,
    );
    expect(screen.getByText('Hello')).toBeTruthy();
  });
});
