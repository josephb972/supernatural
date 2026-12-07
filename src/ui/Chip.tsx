import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from './icons';
import { Text } from './Text';
import { colors, MIN_TOUCH, radius, space } from './tokens';

type Props = {
  label: string;
  selected: boolean;
  onToggle: (next: boolean) => void;
  accessibilityLabel?: string;
};

/** Toggle chip. Selected state = fill + check mark + announced state, never colour alone. */
export function Chip({ label, selected, onToggle, accessibilityLabel }: Props) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ checked: selected }}
      onPress={() => onToggle(!selected)}
      style={[styles.chip, selected && styles.on]}
    >
      <View style={styles.row}>
        {selected && <Icon name="check" size={18} color={colors.onTeal} />}
        <Text size="body" bold={selected} tone={selected ? 'onTeal' : 'ink'}>
          {label}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: MIN_TOUCH,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: colors.controlBorder,
    backgroundColor: colors.surface,
    justifyContent: 'center',
  },
  on: { backgroundColor: colors.teal, borderColor: colors.teal },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
});
