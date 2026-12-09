import { StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { useTheme } from './theme';
import { Text } from './Text';

type Props = {
  /** 0 to 1. Values outside are clamped. */
  progress: number;
  /** Big text in the middle, e.g. "6". */
  value: string;
  /** Small text under it, e.g. "of 8 points". Always shown: the ring is never the only signal. */
  caption: string;
  /** Spoken summary, e.g. "6 of 8 points used". */
  accessibilityLabel: string;
  /** Optional spoken value, e.g. "6 of 8 points planned". */
  valueText?: string;
  size?: number;
  /** Past the limit: ring turns the severe accent (the caption must say so in words). */
  over?: boolean;
};

const STROKE = 10;

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', justifyContent: 'center' },
  centre: { position: 'absolute', alignItems: 'center', justifyContent: 'center' },
});

export function ProgressRing({
  progress,
  value,
  caption,
  accessibilityLabel,
  valueText,
  size = 120,
  over = false,
}: Props) {
  const { colors } = useTheme();
  const p = Math.min(1, Math.max(0, progress));
  const r = (size - STROKE) / 2;
  const c = 2 * Math.PI * r;
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={
        valueText ? { text: valueText } : { min: 0, max: 100, now: Math.round(p * 100) }
      }
      style={[styles.wrap, { width: size, height: size }]}
    >
      <Svg width={size} height={size} importantForAccessibility="no-hide-descendants">
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={colors.surfaceHigh}
          strokeWidth={STROKE}
          fill="none"
        />
        <Circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          stroke={over ? colors.severeText : colors.tealText}
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={`${c} ${c}`}
          strokeDashoffset={c * (1 - p)}
          rotation={-90}
          origin={`${size / 2}, ${size / 2}`}
          fill="none"
        />
      </Svg>
      <View style={styles.centre}>
        <Text variant="headline">{value}</Text>
        <Text variant="caption" tone="muted">
          {caption}
        </Text>
      </View>
    </View>
  );
}
