import { StyleSheet, View } from 'react-native';

import { Icon, type IconName } from './icons';
import { Text } from './Text';
import { useTheme } from './theme';
import { space } from './tokens';

type Props = { title: string; supporting?: string; trailing?: string; icon?: IconName };

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: space.md,
  },
  grow: { flex: 1, gap: 2 },
});

/** Heading above a group of cards or rows. */
export function SectionHeader({ title, supporting, trailing, icon }: Props) {
  const { colors } = useTheme();
  return (
    <View style={styles.row}>
      {icon && <Icon name={icon} size={24} color={colors.tealText} />}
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
