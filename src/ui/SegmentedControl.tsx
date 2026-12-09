import { Pressable, View } from 'react-native';

import { Text } from './Text';
import { makeStyles } from './theme';
import { MIN_TOUCH, radius, space } from './tokens';

type Props<T extends string> = {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  accessibilityLabel: string;
};

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  accessibilityLabel,
}: Props<T>) {
  const styles = useStyles();
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel} style={styles.row}>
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

const useStyles = makeStyles((c) => ({
  row: {
    flexDirection: 'row',
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: c.controlBorder,
    backgroundColor: c.surface,
    padding: 2,
  },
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
