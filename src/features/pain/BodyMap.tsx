import { useEffect, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import type { BodyRegion } from '@/db/models';
import { Button, colors, space, Text } from '@/ui';

import {
  MAP_HEIGHT,
  MAP_WIDTH,
  MARKER,
  ZOOM_LEVELS,
  spotsFor,
  type BodyView,
} from './bodyMapLayout';
import { regionLabel } from './form';
import { painStrings as t } from './strings';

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
  const [step, setStep] = useState(0);
  const scroller = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const zoom = ZOOM_LEVELS[step]!;
  const spots = spotsFor(view, zoom);
  const width = MAP_WIDTH * zoom;
  const height = MAP_HEIGHT * zoom;

  // Zooming keeps the figure centred; the person drags sideways to move around.
  useEffect(() => {
    scroller.current?.scrollTo({ x: (width - MAP_WIDTH) / 2, animated: false });
  }, [width]);

  const canvas = (
    <View style={{ width, height, backgroundColor: colors.background }} testID="body-map-canvas">
      <Image
        testID={`body-image-${view}`}
        source={BODY_IMAGES[view]}
        style={{ position: 'absolute', top: 0, left: 0, width, height }}
        resizeMode="contain"
        accessibilityIgnoresInvertColors
      />
      {spots.map((s) => {
        const on = selected.includes(s.region);
        // Targets keep their size on screen when zoomed; only the picture and the gaps grow.
        const w = Math.max(s.w ?? MARKER, MARKER);
        return (
          <Pressable
            key={s.region}
            testID={`map-${s.region}`}
            accessibilityRole="checkbox"
            accessibilityLabel={regionLabel(s.region)}
            accessibilityState={{ checked: on }}
            onPress={() => onToggle(s.region, !on)}
            style={[
              styles.spot,
              { left: s.x * zoom - w / 2, top: s.y * zoom - MARKER / 2, width: w },
            ]}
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

  return (
    <View
      style={styles.wrap}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID="body-map"
    >
      <View style={styles.zoomRow} accessibilityLabel={t.zoom.group}>
        <Button
          variant="secondary"
          title="−"
          accessibilityLabel={t.zoom.out}
          disabled={step === 0}
          onPress={() => setStep((n) => Math.max(0, n - 1))}
        />
        <Text bold>{t.zoom.level(zoom)}</Text>
        <Button
          variant="secondary"
          title="+"
          accessibilityLabel={t.zoom.in}
          disabled={step === ZOOM_LEVELS.length - 1}
          onPress={() => setStep((n) => Math.min(ZOOM_LEVELS.length - 1, n + 1))}
        />
      </View>
      {zoom === 1 ? (
        <>
          <Text size="small" tone="muted" style={styles.hint}>
            {t.zoom.hint}
          </Text>
          {/* A plain view at 1x, with no scroll container, so the page scrolls as it did before. */}
          <View style={styles.scroller}>{canvas}</View>
        </>
      ) : (
        <ScrollView
          ref={scroller}
          horizontal
          showsHorizontalScrollIndicator
          style={styles.scroller}
          contentContainerStyle={{ width, height }}
        >
          {canvas}
        </ScrollView>
      )}
    </View>
  );
}

const DOT = 34;

const styles = StyleSheet.create({
  wrap: { alignSelf: 'center', gap: space.sm, marginVertical: space.sm },
  zoomRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  hint: { textAlign: 'center' },
  scroller: { width: MAP_WIDTH, alignSelf: 'center' },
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
