import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, type IconName } from './icons';
import { Text } from './Text';
import { colors, MIN_TOUCH, radius } from './tokens';

export type TabItem = {
  key: string;
  label: string;
  icon: IconName;
  active: boolean;
  onPress: () => void;
};

type Props = {
  /** Exactly four tabs; the log button sits in the centre. */
  items: readonly [TabItem, TabItem, TabItem, TabItem];
  onLog: () => void;
};

const BAR_HEIGHT = 78;
const TAB_W = 68;
const TAB_H = 58;
const LOG_SIZE = 60;
const LOG_LIFT = -18;

function Tab({ item }: { item: TabItem }) {
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityLabel={item.label}
      accessibilityState={{ selected: item.active }}
      onPress={item.onPress}
      style={[styles.tab, item.active && styles.tabOn]}
    >
      <Icon name={item.icon} color={item.active ? colors.teal : colors.muted} />
      {/* The bar has a fixed height, so a long label shrinks to fit instead of being cut off at 200% text size. */}
      <Text
        size="caption"
        bold={item.active}
        tone={item.active ? 'teal' : 'muted'}
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.6}
      >
        {item.label}
      </Text>
    </Pressable>
  );
}

export function TabBar({ items, onLog }: Props) {
  return (
    <View accessibilityRole="tablist" style={styles.bar}>
      <Tab item={items[0]} />
      <Tab item={items[1]} />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Log pain or symptom"
        onPress={onLog}
        style={styles.log}
      >
        <Icon name="plus" size={28} color={colors.onTeal} />
      </Pressable>
      <Tab item={items[2]} />
      <Tab item={items[3]} />
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    height: BAR_HEIGHT,
    flexDirection: 'row',
    justifyContent: 'space-around',
    alignItems: 'center',
    backgroundColor: colors.surface,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: 6,
  },
  tab: {
    width: TAB_W,
    paddingHorizontal: 2,
    height: TAB_H,
    minHeight: MIN_TOUCH,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  tabOn: { backgroundColor: colors.tealSoft },
  log: {
    width: LOG_SIZE,
    height: LOG_SIZE,
    borderRadius: radius.pill,
    backgroundColor: colors.teal,
    borderWidth: 4,
    borderColor: colors.background,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: LOG_LIFT,
  },
});
