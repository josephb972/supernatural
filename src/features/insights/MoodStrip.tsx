import { View } from 'react-native';

import { makeStyles, radius, space, Text } from '@/ui';

import type { Point } from './series';
import { insightStrings as t } from './strings';

const CELL_W = 36;
const CELL_H = 46;
const BAR_MAX = 18;

/**
 * One cell per day (or week). Each shows its number and a bar whose height follows the score,
 * so it reads without colour. Not logged is a dashed cell with a dash.
 */
export function MoodStrip({ points }: { points: readonly Point[] }) {
  const styles = useStyles();
  const summary = points
    .filter((p) => p.mind !== null)
    .map((p) => `${p.day.slice(5).replace('-', '/')} ${p.mind}`)
    .join(', ');
  return (
    <View
      accessible
      accessibilityLabel={`${t.moodTitle}. ${summary || t.moodNone}`}
      style={styles.wrap}
    >
      <View style={styles.row}>
        {points.map((p) => (
          <View key={p.day} style={[styles.cell, p.mind === null && styles.empty]}>
            <Text size="caption" bold>
              {p.mind === null ? '–' : String(p.mind)}
            </Text>
            {p.mind !== null && <View style={[styles.bar, { height: (p.mind / 5) * BAR_MAX }]} />}
          </View>
        ))}
      </View>
      <Text size="caption" tone="muted">
        {t.moodScale}
      </Text>
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  wrap: { gap: space.sm },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  cell: {
    width: CELL_W,
    height: CELL_H,
    borderRadius: radius.sm / 2,
    borderWidth: 1,
    borderColor: c.controlBorder,
    backgroundColor: c.mindSoft,
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingTop: 3,
    overflow: 'hidden',
  },
  empty: { backgroundColor: c.surface, borderStyle: 'dashed' },
  bar: { width: '100%', backgroundColor: c.mind },
}));
