import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, type IconName } from './icons';
import { makeStyles, useTheme } from './theme';
import { Text } from './Text';
import { MIN_TOUCH, NAV_HEIGHT, radius, space } from './tokens';

export type NavItem = {
  key: string;
  label: string;
  icon: IconName;
  active: boolean;
  onPress: () => void;
};

/** Pill indicator size from Material 3. */
const PILL_W = 64;
const PILL_H = 32;

const useStyles = makeStyles((c) => ({
  bar: {
    minHeight: NAV_HEIGHT,
    flexDirection: 'row',
    backgroundColor: c.surfaceLow,
    paddingTop: space.md,
    paddingBottom: space.md,
    paddingHorizontal: space.sm,
  },
  pill: {
    width: PILL_W,
    height: PILL_H,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pillOn: { backgroundColor: c.tealContainer },
}));

const local = StyleSheet.create({
  item: { flex: 1, minHeight: MIN_TOUCH, alignItems: 'center', gap: space.xs },
});

/** Material 3 style navigation bar: icon in a pill when selected, the label is always visible. */
export function NavigationBar({ items }: { items: readonly NavItem[] }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View accessibilityRole="tablist" style={styles.bar}>
      {items.map((item) => (
        <Pressable
          key={item.key}
          accessibilityRole="tab"
          accessibilityLabel={item.label}
          accessibilityState={{ selected: item.active }}
          onPress={item.onPress}
          style={local.item}
        >
          <View style={[styles.pill, item.active && styles.pillOn]}>
            <Icon name={item.icon} color={item.active ? colors.onTealContainer : colors.muted} />
          </View>
          <Text
            variant="caption"
            bold={item.active}
            tone={item.active ? 'ink' : 'muted'}
            numberOfLines={1}
            adjustsFontSizeToFit
            minimumFontScale={0.7}
          >
            {item.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
