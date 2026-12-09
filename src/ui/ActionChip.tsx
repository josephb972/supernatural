import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, type IconName } from './icons';
import { makeStyles, useTheme } from './theme';
import { Text } from './Text';
import { MIN_TOUCH, radius, space } from './tokens';

type Props = {
  label: string;
  icon?: IconName;
  onPress: () => void;
  accessibilityLabel?: string;
};

const useStyles = makeStyles((c) => ({
  chip: {
    minHeight: MIN_TOUCH,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    backgroundColor: c.tealContainer,
    justifyContent: 'center',
  },
}));

const local = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});

/** A tap-to-do chip (opens something). Not a toggle: use `Chip` for on/off choices. */
export function ActionChip({ label, icon, onPress, accessibilityLabel }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      style={({ pressed }) => [styles.chip, pressed && { opacity: 0.85 }]}
    >
      <View style={local.row}>
        {icon && <Icon name={icon} size={20} color={colors.onTealContainer} />}
        <Text bold tone="onTealContainer">
          {label}
        </Text>
      </View>
    </Pressable>
  );
}
