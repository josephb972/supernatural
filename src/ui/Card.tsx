import { StyleSheet, View, type ViewProps } from 'react-native';

import { colors, radius, space } from './tokens';

type Props = ViewProps & { tone?: 'plain' | 'accent' };

export function Card({ tone = 'plain', style, ...rest }: Props) {
  return <View {...rest} style={[styles.card, tone === 'accent' && styles.accent, style]} />;
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    padding: space.lg,
    gap: space.md,
  },
  accent: { backgroundColor: colors.teal, borderColor: colors.teal },
});
