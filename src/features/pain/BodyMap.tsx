import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, Rect } from 'react-native-svg';

import type { BodyRegion } from '@/db/models';
import { colors, space, Text } from '@/ui';

import { MAP_HEIGHT, MAP_WIDTH, MARKER, spotsFor, type BodyView } from './bodyMapLayout';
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

function Silhouette() {
  const fill = colors.keptSoft;
  const stroke = colors.border;
  return (
    <Svg width={MAP_WIDTH} height={MAP_HEIGHT} style={StyleSheet.absoluteFill}>
      <Circle cx={150} cy={30} r={28} fill={fill} stroke={stroke} strokeWidth={2} />
      <Rect
        x={134}
        y={56}
        width={32}
        height={60}
        rx={10}
        fill={fill}
        stroke={stroke}
        strokeWidth={2}
      />
      <Rect
        x={72}
        y={112}
        width={156}
        height={200}
        rx={44}
        fill={fill}
        stroke={stroke}
        strokeWidth={2}
      />
      <Rect
        x={38}
        y={124}
        width={36}
        height={180}
        rx={18}
        fill={fill}
        stroke={stroke}
        strokeWidth={2}
      />
      <Rect
        x={226}
        y={124}
        width={36}
        height={180}
        rx={18}
        fill={fill}
        stroke={stroke}
        strokeWidth={2}
      />
      <Rect
        x={96}
        y={300}
        width={50}
        height={250}
        rx={24}
        fill={fill}
        stroke={stroke}
        strokeWidth={2}
      />
      <Rect
        x={154}
        y={300}
        width={50}
        height={250}
        rx={24}
        fill={fill}
        stroke={stroke}
        strokeWidth={2}
      />
      <Ellipse cx={116} cy={580} rx={24} ry={14} fill={fill} stroke={stroke} strokeWidth={2} />
      <Ellipse cx={184} cy={580} rx={24} ry={14} fill={fill} stroke={stroke} strokeWidth={2} />
    </Svg>
  );
}

const styles = StyleSheet.create({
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
  dotOff: { backgroundColor: colors.surface, borderColor: colors.controlBorder },
  dotOn: { backgroundColor: colors.teal, borderColor: colors.tealDeep },
});
