import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, type IconName } from './icons';
import { makeStyles, useTheme } from './theme';
import { Text } from './Text';
import { layout, MIN_TOUCH, radius, space } from './tokens';

export type AppBarAction = { label: string; icon: IconName; onPress: () => void };

type Props = {
  title: string;
  /** Small line above the title, e.g. the date. */
  eyebrow?: string;
  /** Shows a back button when given. */
  onBack?: () => void;
  /** Up to two icon actions on the right (each 48dp). */
  actions?: readonly AppBarAction[];
};

const useStyles = makeStyles((c) => ({
  bar: {
    paddingHorizontal: layout.screen,
    paddingTop: space.sm,
    paddingBottom: space.md,
    gap: space.xs,
  },
  button: {
    minWidth: MIN_TOUCH,
    minHeight: MIN_TOUCH,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { backgroundColor: c.surfaceHigh },
}));

const local = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: MIN_TOUCH,
  },
  end: { flexDirection: 'row', alignItems: 'center' },
});

function IconButton({ label, icon, onPress }: AppBarAction) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <Icon name={icon} size={24} color={colors.ink} />
    </Pressable>
  );
}

/**
 * Large top app bar. The title stays a static large headline (no collapse on scroll): it keeps
 * working at 200% text size and avoids scroll-linked motion.
 */
export function TopAppBar({ title, eyebrow, onBack, actions = [] }: Props) {
  const styles = useStyles();
  return (
    <View style={styles.bar}>
      <View style={local.row}>
        {onBack ? <IconButton label="Back" icon="back" onPress={onBack} /> : <View />}
        <View style={local.end}>
          {actions.map((a) => (
            <IconButton key={a.label} {...a} />
          ))}
        </View>
      </View>
      {eyebrow && (
        <Text variant="caption" tone="muted">
          {eyebrow}
        </Text>
      )}
      <Text variant="headline" accessibilityRole="header">
        {title}
      </Text>
    </View>
  );
}
