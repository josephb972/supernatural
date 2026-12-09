import { Image, Pressable, StyleSheet, View } from 'react-native';

import type { BodyRegion } from '@/db/models';
import { colors, space, Text } from '@/ui';

import { MAP_HEIGHT, MAP_WIDTH, MARKER, spotsFor, type BodyView } from './bodyMapLayout';
import { regionLabel } from './form';

/**
 * The neutral body drawings. Pure decoration: no text in the pictures, and every region is also
 * a button on top and an item in the list, so nothing depends on the artwork being exact.
 */
const BODY_IMAGES = {
  front: require('../../../assets/body/neutral-front.webp'),
  back: require('../../../assets/body/neutral-back.webp'),
} as const;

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
      <Image
        testID={`body-image-${view}`}
        source={BODY_IMAGES[view]}
        style={styles.image}
        resizeMode="contain"
        accessibilityIgnoresInvertColors
      />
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

const styles = StyleSheet.create({
  image: { position: 'absolute', top: 0, left: 0, width: MAP_WIDTH, height: MAP_HEIGHT },
  map: {
    width: MAP_WIDTH,
    height: MAP_HEIGHT,
    alignSelf: 'center',
    marginVertical: space.sm,
    backgroundColor: colors.background,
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
