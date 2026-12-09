import { StyleSheet, View } from 'react-native';

import type { BodyRegion } from '@/db/models';
import { Button, MIN_TOUCH, space, Text, painLabel } from '@/ui';

import { regionLabel } from './form';
import { painStrings as t } from './strings';

type Props = {
  regions: readonly BodyRegion[];
  /** The overall strength, used for places without their own. */
  overall: number | null;
  values: Partial<Record<BodyRegion, number>>;
  onChange: (region: BodyRegion, value: number | null) => void;
};

/**
 * Optional: one stepper per chosen place when she wants a place to differ from the overall
 * strength. Hidden for a single place. Nothing here is required to save.
 */
export function RegionStrengthRows({ regions, overall, values, onChange }: Props) {
  if (regions.length < 2) return null;
  const base = overall ?? 0;
  return (
    <View style={styles.wrap}>
      <Text accessibilityRole="header" bold>
        {t.perPlace.heading}
      </Text>
      {regions.map((r) => {
        const place = regionLabel(r);
        const own = values[r];
        const shown = own ?? base;
        const summary =
          own === undefined
            ? t.perPlace.same(
                place,
                overall === null ? 'not set' : `${base} of 10, ${painLabel(base)}`,
              )
            : t.perPlace.own(place, own);
        return (
          <View key={r} style={styles.row}>
            <Text style={styles.grow}>{summary}</Text>
            <Button
              variant="secondary"
              title="−"
              accessibilityLabel={t.perPlace.less(place)}
              disabled={shown <= 0}
              onPress={() => onChange(r, Math.max(0, shown - 1))}
            />
            <Button
              variant="secondary"
              title="+"
              accessibilityLabel={t.perPlace.more(place)}
              disabled={shown >= 10}
              onPress={() => onChange(r, Math.min(10, shown + 1))}
            />
            {own !== undefined && (
              <Button
                variant="quiet"
                title={t.perPlace.resetShort}
                accessibilityLabel={t.perPlace.reset(place)}
                onPress={() => onChange(r, null)}
              />
            )}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: space.sm,
    minHeight: MIN_TOUCH,
  },
  grow: { flexGrow: 1, flexBasis: 160 },
});
