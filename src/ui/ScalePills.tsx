import { Pressable, View } from 'react-native';

import { tick } from './haptics';
import { Icon } from './icons';
import { Text } from './Text';
import { makeStyles, useTheme } from './theme';
import { radius, space } from './tokens';

export type ScaleValue = 1 | 2 | 3 | 4 | 5;

type Props = {
  /** Five labels, lowest to highest, e.g. Empty..Full. */
  labels: readonly [string, string, string, string, string];
  value: ScaleValue | null;
  onChange: (value: ScaleValue) => void;
  /** Name of what is being rated, e.g. "Energy". Used in screen reader labels. */
  accessibilityLabel: string;
  tone?: 'teal' | 'mind';
};

const SCALE_MIN_HEIGHT = 64;

export function ScalePills({ labels, value, onChange, accessibilityLabel, tone = 'teal' }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const fill = tone === 'mind' ? colors.mind : colors.teal;
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel} style={styles.row}>
      {labels.map((label, i) => {
        const n = (i + 1) as ScaleValue;
        const on = value === n;
        return (
          <Pressable
            key={n}
            accessibilityRole="radio"
            accessibilityLabel={`${accessibilityLabel} ${n} of 5, ${label}`}
            accessibilityState={{ checked: on }}
            onPress={() => {
              tick();
              onChange(n);
            }}
            style={[styles.pill, on && { backgroundColor: fill, borderColor: fill }]}
          >
            <Text size="large" bold tone={on ? 'onTeal' : 'ink'}>
              {String(n)}
            </Text>
            <Text
              size="caption"
              tone={on ? 'onTeal' : 'ink'}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {label}
            </Text>
            {on && <Icon name="check" size={14} color={colors.onTeal} />}
          </Pressable>
        );
      })}
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  row: { flexDirection: 'row', gap: 6 },
  pill: {
    flex: 1,
    minWidth: 0,
    minHeight: SCALE_MIN_HEIGHT,
    borderRadius: radius.sm,
    borderWidth: 2,
    borderColor: c.controlBorder,
    backgroundColor: c.surface,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
    paddingHorizontal: space.xs,
  },
}));
