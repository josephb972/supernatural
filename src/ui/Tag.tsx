import { StyleSheet, View } from 'react-native';

import { Text } from './Text';
import { colors, radius, space } from './tokens';

export type TagKind = 'essential' | 'kept' | 'shortened' | 'moved' | 'optional' | 'bonus';

const KIND: Record<TagKind, { label: string; bg: string; fg: string }> = {
  essential: { label: 'Essential', bg: colors.tealSoft, fg: colors.tealDeep },
  kept: { label: 'Kept', bg: colors.keptSoft, fg: colors.keptDeep },
  shortened: { label: 'Shortened', bg: colors.movedSoft, fg: colors.movedDeep },
  moved: { label: 'Moved', bg: colors.movedSoft, fg: colors.movedDeep },
  optional: { label: 'Optional', bg: colors.laterSoft, fg: colors.laterDeep },
  bonus: { label: 'Bonus', bg: colors.mindSoft, fg: colors.mindDeep },
};

/** Status tag. The word is always shown, so meaning never depends on colour. */
export function Tag({ kind, label }: { kind: TagKind; label?: string }) {
  const k = { ...KIND[kind], label: label ?? KIND[kind].label };
  return (
    <View accessible accessibilityLabel={k.label} style={[styles.tag, { backgroundColor: k.bg }]}>
      <Text size="caption" bold style={{ color: k.fg }}>
        {k.label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: { paddingHorizontal: space.md, paddingVertical: space.xs, borderRadius: radius.pill },
});
