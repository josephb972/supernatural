import { Pressable, View } from 'react-native';

import { tick } from './haptics';
import { Icon } from './icons';
import { Text } from './Text';
import { makeStyles, useTheme } from './theme';
import { MIN_TOUCH, radius, space } from './tokens';

export const PAIN_MIN = 0;
export const PAIN_MAX = 10;

export function painLabel(strength: number): 'Mild' | 'Moderate' | 'Severe' {
  if (strength <= 3) return 'Mild';
  if (strength <= 6) return 'Moderate';
  return 'Severe';
}

type Props = {
  value: number;
  onChange: (value: number) => void;
};

const BAR_BASE = 10;
const BAR_STEP = 3;

function clamp(n: number) {
  return Math.min(PAIN_MAX, Math.max(PAIN_MIN, n));
}

/**
 * Pain strength 0-10: big number, text label, +/- buttons and a bar.
 * The bar grows in height as well as fill, so it reads without colour.
 */
export function PainStrength({ value, onChange }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const label = painLabel(value);
  const severe = value >= 7;
  return (
    <View style={styles.wrap}>
      <View style={styles.top}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Decrease pain strength"
          accessibilityState={{ disabled: value <= PAIN_MIN }}
          disabled={value <= PAIN_MIN}
          onPress={() => {
            tick();
            onChange(clamp(value - 1));
          }}
          style={[styles.step, value <= PAIN_MIN && styles.disabled]}
        >
          <Icon name="minus" size={28} color={colors.tealText} />
        </Pressable>
        <View
          accessible
          accessibilityRole="adjustable"
          accessibilityLabel="Pain strength"
          accessibilityValue={{ text: `${value} of 10, ${label}` }}
          accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
          onAccessibilityAction={(e) => {
            if (e.nativeEvent.actionName === 'increment') onChange(clamp(value + 1));
            if (e.nativeEvent.actionName === 'decrement') onChange(clamp(value - 1));
          }}
          style={styles.readout}
        >
          <Text bold style={[styles.number, severe && { color: colors.severeText }]}>
            {String(value)}
          </Text>
          <Text size="large" bold tone={severe ? 'severe' : 'ink'}>
            {label}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Increase pain strength"
          accessibilityState={{ disabled: value >= PAIN_MAX }}
          disabled={value >= PAIN_MAX}
          onPress={() => {
            tick();
            onChange(clamp(value + 1));
          }}
          style={[styles.step, value >= PAIN_MAX && styles.disabled]}
        >
          <Icon name="plus" size={28} color={colors.tealText} />
        </Pressable>
      </View>
      <View style={styles.bar} importantForAccessibility="no-hide-descendants">
        {Array.from({ length: PAIN_MAX }, (_, i) => (
          <View
            key={i}
            style={[
              styles.seg,
              { height: BAR_BASE + i * BAR_STEP },
              i < value ? styles.segOn : styles.segOff,
            ]}
          />
        ))}
      </View>
      <View style={styles.scale}>
        <Text size="caption" tone="muted">
          0 none
        </Text>
        <Text size="caption" tone="muted">
          10 worst
        </Text>
      </View>
    </View>
  );
}

const NUMBER_SIZE = 56;

const useStyles = makeStyles((c) => ({
  wrap: { gap: space.md },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  step: {
    width: MIN_TOUCH + 8,
    height: MIN_TOUCH + 8,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: c.teal,
    backgroundColor: c.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabled: { opacity: 0.4 },
  readout: { alignItems: 'center' },
  number: { fontSize: NUMBER_SIZE, lineHeight: NUMBER_SIZE + 6 },
  bar: { flexDirection: 'row', alignItems: 'flex-end', gap: 4, height: BAR_BASE + 9 * BAR_STEP },
  seg: { flex: 1, borderRadius: 4 },
  segOn: { backgroundColor: c.teal },
  segOff: { backgroundColor: c.border, borderWidth: 1, borderColor: c.controlBorder },
  scale: { flexDirection: 'row', justifyContent: 'space-between' },
}));
