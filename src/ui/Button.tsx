import { Pressable, StyleSheet } from 'react-native';

import { Text } from './Text';
import { colors, MIN_TOUCH, PRIMARY_TOUCH, radius, space } from './tokens';

export type ButtonVariant = 'primary' | 'secondary' | 'quiet';

type Props = {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  /** Defaults to the title. Set when the visible text needs more context. */
  accessibilityLabel?: string;
  accessibilityHint?: string;
  disabled?: boolean;
};

export function Button({
  title,
  onPress,
  variant = 'primary',
  accessibilityLabel,
  accessibilityHint,
  disabled = false,
}: Props) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.base,
        variant === 'primary' && styles.primary,
        variant === 'secondary' && styles.secondary,
        variant === 'quiet' && styles.quiet,
        pressed && styles.pressed,
        disabled && styles.disabled,
      ]}
    >
      <Text
        bold={variant !== 'quiet'}
        size={variant === 'primary' ? 'large' : 'body'}
        tone={variant === 'primary' ? 'ink' : 'teal'}
        style={variant === 'quiet' ? styles.underline : styles.center}
      >
        {title}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: MIN_TOUCH,
    paddingHorizontal: space.xl,
    paddingVertical: space.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: { minHeight: PRIMARY_TOUCH, borderRadius: radius.pill, backgroundColor: colors.amber },
  secondary: {
    borderRadius: radius.pill,
    backgroundColor: colors.surface,
    borderWidth: 2,
    borderColor: colors.teal,
  },
  quiet: { backgroundColor: 'transparent' },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.5 },
  center: { textAlign: 'center' },
  underline: { textAlign: 'center', textDecorationLine: 'underline' },
});
