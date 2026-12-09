import { Pressable, useWindowDimensions, View } from 'react-native';

import { Text } from './Text';
import { makeStyles } from './theme';
import { MIN_TOUCH, radius, space } from './tokens';

type Props<T extends string> = {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel: string;
  /** At or above this system font scale the options stack vertically so labels never truncate. */
  stackAt?: number;
};

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
  stackAt = STACK_AT,
}: Props<T>) {
  const styles = useStyles();
  const { fontScale } = useWindowDimensions();
  const stacked = fontScale >= stackAt;
  return (
    <View
      accessibilityRole="radiogroup"
      accessibilityLabel={accessibilityLabel}
      style={[styles.row, stacked && styles.stacked]}
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityLabel={o.label}
            accessibilityState={{ checked: on }}
            onPress={() => onChange(o.value)}
            style={[styles.seg, on && styles.on]}
          >
            <Text size="body" bold={on} tone={on ? 'onTeal' : 'ink'} style={styles.label}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const STACK_AT = 1.5;

const useStyles = makeStyles((c) => ({
  row: {
    flexDirection: 'row',
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: c.controlBorder,
    backgroundColor: c.surface,
    padding: 2,
  },
  stacked: { flexDirection: 'column', borderRadius: radius.md },
  seg: {
    flex: 1,
    minHeight: MIN_TOUCH,
    borderRadius: radius.pill,
    paddingHorizontal: space.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  on: { backgroundColor: c.teal },
  label: { textAlign: 'center' },
}));
