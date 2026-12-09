import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from './icons';
import { makeStyles, useTheme } from './theme';
import { Text } from './Text';
import { MIN_TOUCH, radius, space } from './tokens';

type Props = {
  label: string;
  selected: boolean;
  onToggle: (next: boolean) => void;
  accessibilityLabel?: string;
};

const useStyles = makeStyles((c) => ({
  chip: {
    minHeight: MIN_TOUCH,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: c.controlBorder,
    backgroundColor: c.surface,
    justifyContent: 'center',
  },
  on: { backgroundColor: c.teal, borderColor: c.teal },
}));

const row = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
});

/** Toggle chip. Selected state = fill + check mark + announced state, never colour alone. */
export function Chip({ label, selected, onToggle, accessibilityLabel }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ checked: selected }}
      onPress={() => onToggle(!selected)}
      style={[styles.chip, selected && styles.on]}
    >
      <View style={row.row}>
        {selected && <Icon name="check" size={18} color={colors.onTeal} />}
        <Text size="body" bold={selected} tone={selected ? 'onTeal' : 'ink'}>
          {label}
        </Text>
      </View>
    </Pressable>
  );
}
