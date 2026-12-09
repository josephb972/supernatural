import { StyleSheet, View, type DimensionValue } from 'react-native';

import { makeStyles } from './theme';
import { radius, space } from './tokens';

const useStyles = makeStyles((c) => ({
  block: { backgroundColor: c.surfaceHigh, borderRadius: radius.xs },
}));

/** A static placeholder shape. Deliberately no shimmer: nothing moves while loading. */
export function Skeleton({
  width = '100%',
  height = 16,
}: {
  width?: DimensionValue;
  height?: number;
}) {
  const styles = useStyles();
  return <View style={[styles.block, { width, height }]} />;
}

const local = StyleSheet.create({ list: { gap: space.md } });

/** Placeholder for a loading list or card; announced once as "Loading". */
export function SkeletonList({ rows = 3 }: { rows?: number }) {
  return (
    <View accessible accessibilityLabel="Loading" style={local.list}>
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} style={local.list} importantForAccessibility="no-hide-descendants">
          <Skeleton width="60%" height={18} />
          <Skeleton height={14} />
        </View>
      ))}
    </View>
  );
}
