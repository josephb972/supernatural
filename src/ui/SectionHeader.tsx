import { StyleSheet, View } from 'react-native';

import { Text } from './Text';
import { space } from './tokens';

type Props = { title: string; supporting?: string; trailing?: string };

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    gap: space.md,
  },
  grow: { flex: 1, gap: 2 },
});

/** Heading above a group of cards or rows. */
export function SectionHeader({ title, supporting, trailing }: Props) {
  return (
    <View style={styles.row}>
      <View style={styles.grow}>
        <Text variant="title" accessibilityRole="header">
          {title}
        </Text>
        {supporting && (
          <Text size="small" tone="muted">
            {supporting}
          </Text>
        )}
      </View>
      {trailing && (
        <Text size="small" tone="muted">
          {trailing}
        </Text>
      )}
    </View>
  );
}
