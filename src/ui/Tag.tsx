import { StyleSheet, View } from 'react-native';

import { Icon, type IconName } from './icons';
import { useTheme } from './theme';
import { Text } from './Text';
import { radius, space } from './tokens';

export type TagKind = 'essential' | 'kept' | 'shortened' | 'moved' | 'optional' | 'bonus';

const KIND = {
  essential: { label: 'Essential', bg: 'tealSoft', fg: 'tealDeep' },
  kept: { label: 'Kept', bg: 'keptSoft', fg: 'keptDeep' },
  shortened: { label: 'Shortened', bg: 'movedSoft', fg: 'movedDeep' },
  moved: { label: 'Moved', bg: 'movedSoft', fg: 'movedDeep' },
  optional: { label: 'Optional', bg: 'laterSoft', fg: 'laterDeep' },
  bonus: { label: 'Bonus', bg: 'mindSoft', fg: 'mindDeep' },
} as const;

/** Status badge. The word is always shown (and may carry an icon), so meaning never depends on colour. */
export function Tag({ kind, label, icon }: { kind: TagKind; label?: string; icon?: IconName }) {
  const { colors } = useTheme();
  const k = KIND[kind];
  const text = label ?? k.label;
  return (
    <View
      accessible
      accessibilityLabel={text}
      style={[styles.tag, { backgroundColor: colors[k.bg] }]}
    >
      {icon && <Icon name={icon} size={14} color={colors[k.fg]} />}
      <Text size="caption" bold style={{ color: colors[k.fg] }}>
        {text}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    borderRadius: radius.pill,
  },
});
