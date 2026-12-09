import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, Rect } from 'react-native-svg';

import type { BodyRegion } from '@/db/models';
import { makeStyles, space, Text, useTheme } from '@/ui';

import {
  MAP_HEIGHT,
  MAP_WIDTH,
  MARKER,
  SILHOUETTE,
  spotsFor,
  type BodyView,
} from './bodyMapLayout';
import { regionLabel } from './form';

type Props = {
  view: BodyView;
  selected: readonly BodyRegion[];
  /** Strength shown on each marker (the entry strength), or null before it is set. */
  strength: number | null;
  onToggle: (region: BodyRegion, next: boolean) => void;
};

/**
 * Tap-to-add body map. It is a convenience for sighted touch users: the same regions are
 * available as a list (see PainLogScreen), so this is hidden from screen readers to avoid
 * reading every region twice.
 */
export function BodyMap({ view, selected, strength, onToggle }: Props) {
  const styles = useStyles();
  const spots = spotsFor(view);
  return (
    <View
      style={styles.map}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID="body-map"
    >
      <Silhouette />
      {spots.map((s) => {
        const on = selected.includes(s.region);
        const w = Math.max(s.w ?? MARKER, MARKER);
        return (
          <Pressable
            key={s.region}
            testID={`map-${s.region}`}
            accessibilityRole="checkbox"
            accessibilityLabel={regionLabel(s.region)}
            accessibilityState={{ checked: on }}
            onPress={() => onToggle(s.region, !on)}
            style={[styles.spot, { left: s.x - w / 2, top: s.y - MARKER / 2, width: w }]}
          >
            <View style={[styles.dot, on ? styles.dotOn : styles.dotOff]}>
              {on && (
                <Text size="body" bold tone="onTeal">
                  {strength === null ? '•' : String(strength)}
                </Text>
              )}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const DOT = 34;

const local = StyleSheet.create({
  fill: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 },
});

function Silhouette() {
  const { colors } = useTheme();
  const common = { fill: colors.keptSoft, stroke: colors.border, strokeWidth: 2 };
  return (
    <Svg width={MAP_WIDTH} height={MAP_HEIGHT} style={local.fill}>
      {SILHOUETTE.map((s, i) =>
        s.kind === 'circle' ? (
          <Circle key={i} cx={s.cx} cy={s.cy} r={s.r} {...common} />
        ) : s.kind === 'rect' ? (
          <Rect key={i} x={s.x} y={s.y} width={s.width} height={s.height} rx={s.rx} {...common} />
        ) : (
          <Ellipse key={i} cx={s.cx} cy={s.cy} rx={s.rx} ry={s.ry} {...common} />
        ),
      )}
    </Svg>
  );
}

const useStyles = makeStyles((c) => ({
  map: {
    width: MAP_WIDTH,
    height: MAP_HEIGHT,
    alignSelf: 'center',
    marginVertical: space.sm,
  },
  spot: { position: 'absolute', height: MARKER, alignItems: 'center', justifyContent: 'center' },
  dot: {
    minWidth: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dotOff: { backgroundColor: c.surface, borderColor: c.controlBorder },
  dotOn: { backgroundColor: c.teal, borderColor: c.tealDeep },
}));
