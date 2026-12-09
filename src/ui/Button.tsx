import { Pressable, StyleSheet, View } from 'react-native';

import { Icon, type IconName } from './icons';
import { makeStyles, useTheme } from './theme';
import { Text } from './Text';
import { MIN_TOUCH, PRIMARY_TOUCH, radius, space } from './tokens';

/** primary = filled (amber, one per screen), tonal, secondary = outlined, quiet = text button. */
export type ButtonVariant = 'primary' | 'tonal' | 'secondary' | 'quiet';

type Props = {
  title: string;
  onPress: () => void;
  variant?: ButtonVariant;
  /** Optional leading icon (decorative; the title is the label). */
  icon?: IconName;
  /** Defaults to the title. Set when the visible text needs more context. */
  accessibilityLabel?: string;
  accessibilityHint?: string;
  disabled?: boolean;
};

const useStyles = makeStyles((c) => ({
  base: {
    minHeight: MIN_TOUCH,
    paddingHorizontal: space.xl,
    paddingVertical: space.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primary: { minHeight: PRIMARY_TOUCH, borderRadius: radius.pill, backgroundColor: c.amber },
  tonal: { borderRadius: radius.pill, backgroundColor: c.tealContainer },
  secondary: {
    borderRadius: radius.pill,
    backgroundColor: c.surface,
    borderWidth: 2,
    borderColor: c.tealText,
  },
  quiet: { backgroundColor: 'transparent' },
}));

const local = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.5 },
  center: { textAlign: 'center' },
  underline: { textAlign: 'center', textDecorationLine: 'underline' },
});

export function Button({
  title,
  onPress,
  variant = 'primary',
  icon,
  accessibilityLabel,
  accessibilityHint,
  disabled = false,
}: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const textColor =
    variant === 'primary'
      ? colors.onAmber
      : variant === 'tonal'
        ? colors.onTealContainer
        : colors.tealText;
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
        styles[variant],
        pressed && local.pressed,
        disabled && local.disabled,
      ]}
    >
      <View style={local.row}>
        {icon && <Icon name={icon} size={20} color={textColor} />}
        <Text
          bold={variant !== 'quiet'}
          size={variant === 'primary' ? 'large' : 'body'}
          tone={
            variant === 'primary' ? 'onAmber' : variant === 'tonal' ? 'onTealContainer' : 'teal'
          }
          style={variant === 'quiet' ? local.underline : local.center}
        >
          {title}
        </Text>
      </View>
    </Pressable>
  );
}
