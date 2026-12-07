import { Pressable, StyleSheet } from 'react-native';

import { colors, radius, Text } from '@/ui';

/** Flare-mode button: very large, one per row, easy to hit with a thumb on a bad day. */
export const BIG_TOUCH = 96;

export function BigButton({
  title,
  onPress,
  accessibilityLabel,
  disabled,
}: {
  title: string;
  onPress: () => void;
  accessibilityLabel?: string;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [styles.btn, pressed && styles.pressed, disabled && styles.disabled]}
    >
      <Text size="title" bold tone="onTeal" style={styles.text}>
        {title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: {
    minHeight: BIG_TOUCH,
    borderRadius: radius.md,
    backgroundColor: colors.teal,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 16,
  },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.5 },
  text: { textAlign: 'center' },
});
