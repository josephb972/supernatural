import { StyleSheet } from 'react-native';

import { Card } from './Card';
import { Text } from './Text';
import { space } from './tokens';

type Props = { label: string; value: string; supporting?: string };

const styles = StyleSheet.create({ tile: { flex: 1, gap: space.xs } });

/** A single figure with a label, e.g. "Pain today" / "6 of 10". */
export function StatTile({ label, value, supporting }: Props) {
  return (
    <Card
      accessible
      accessibilityLabel={`${label}: ${value}${supporting ? `. ${supporting}` : ''}`}
      style={styles.tile}
    >
      <Text size="small" tone="muted">
        {label}
      </Text>
      <Text variant="headline">{value}</Text>
      {supporting && (
        <Text size="small" tone="muted">
          {supporting}
        </Text>
      )}
    </Card>
  );
}
