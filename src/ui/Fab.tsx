import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, type IconName } from './icons';
import { makeStyles, useTheme } from './theme';
import { Text } from './Text';
import { elevation, PRIMARY_TOUCH, radius, space } from './tokens';

type Props = {
  label: string;
  icon?: IconName;
  onPress: () => void;
  accessibilityHint?: string;
  /** Distance from the bottom of the screen area; the screen adds the navigation bar and inset. */
  bottomOffset?: number;
};

const useStyles = makeStyles((c) => ({
  fab: {
    position: 'absolute',
    right: space.lg,
    minHeight: PRIMARY_TOUCH,
    paddingHorizontal: space.xl,
    borderRadius: radius.md,
    backgroundColor: c.amber,
    alignItems: 'center',
    justifyContent: 'center',
    ...elevation.raised,
  },
}));

const local = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
});

/** Extended floating action button. One per screen, bottom-right, in thumb reach. */
export function Fab({
  label,
  icon = 'plus',
  onPress,
  accessibilityHint,
  bottomOffset = space.lg,
}: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      style={[styles.fab, { bottom: bottomOffset }]}
    >
      <View style={local.row}>
        <Icon name={icon} size={24} color={colors.onAmber} />
        <Text size="large" bold tone="onAmber">
          {label}
        </Text>
      </View>
    </Pressable>
  );
}
