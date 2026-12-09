import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { PainEntry } from '@/db/models';
import { painStrings } from '@/features/pain/strings';
import { formatClock, formatDayLong, localDay } from '@/lib/dates';
import { Button, Card, colors, painLabel, radius, space, Text } from '@/ui';

import { groupPainByRegion, type RegionEvent } from './painByRegion';
import { insightStrings as t } from './strings';

const BAR_HEIGHT = 12;
const SEVERE_FROM = 7;

const when = (ms: number) => `${formatDayLong(localDay(ms))}, ${formatClock(ms)}`;
const duration = (e: RegionEvent) =>
  e.ongoing
    ? painStrings.duration.ongoing
    : e.durationKind
      ? painStrings.durations[e.durationKind]
      : t.byPlace.lastedNone;

/** Every logged pain grouped by body place, with how strong and how long, in words and bars. */
export function PainByPlace({ entries }: { entries: readonly PainEntry[] }) {
  const groups = useMemo(() => groupPainByRegion(entries), [entries]);
  const [open, setOpen] = useState<string | null>(null);

  return (
    <>
      <Text accessibilityRole="header" size="large" bold>
        {t.byPlace.heading}
      </Text>
      <Text tone="muted">{t.byPlace.intro}</Text>
      {groups.length === 0 && <Text tone="muted">{t.byPlace.none}</Text>}
      {groups.map((g) => {
        const place = painStrings.regions[g.region];
        const isOpen = open === g.region;
        const severe = g.average >= SEVERE_FROM;
        return (
          <Card key={g.region}>
            <View style={styles.between}>
              <Text accessibilityRole="header" bold>
                {place}
              </Text>
              <Text bold>{t.byPlace.times(g.count)}</Text>
            </View>
            <View
              accessible
              accessibilityRole="progressbar"
              accessibilityLabel={t.byPlace.barLabel(place, g.average)}
              accessibilityValue={{ min: 0, max: 10, now: g.average }}
              style={styles.track}
            >
              <View
                style={[
                  styles.fill,
                  severe && styles.fillSevere,
                  { width: `${Math.min(100, g.average * 10)}%` },
                ]}
              />
              <View style={[styles.worst, { left: `${Math.min(100, g.max * 10)}%` }]} />
            </View>
            <Text>{t.byPlace.intensity(g.average, g.max, painLabel(g.max))}</Text>
            <Text>
              {t.byPlace.lasted(
                g.typicalDuration ? painStrings.durations[g.typicalDuration] : t.byPlace.lastedNone,
              )}
            </Text>
            {g.ongoingCount > 0 && <Text tone="muted">{t.byPlace.ongoing(g.ongoingCount)}</Text>}
            <Text size="small" tone="muted">
              {t.byPlace.latest(when(g.lastAt))}
            </Text>
            <Button
              variant="quiet"
              title={isOpen ? t.byPlace.hide : t.byPlace.show}
              accessibilityLabel={isOpen ? t.byPlace.hideLabel(place) : t.byPlace.showLabel(place)}
              onPress={() => setOpen(isOpen ? null : g.region)}
            />
            {isOpen &&
              g.events.map((e, i) => (
                <Text key={`${e.id}-${i}`} size="small">
                  {t.byPlace.entryLine(
                    when(e.occurredAt),
                    e.strength,
                    painLabel(e.strength),
                    duration(e),
                  )}
                </Text>
              ))}
          </Card>
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  between: { flexDirection: 'row', justifyContent: 'space-between', gap: space.md },
  track: {
    height: BAR_HEIGHT,
    borderRadius: radius.pill,
    backgroundColor: colors.border,
    borderWidth: 1,
    borderColor: colors.controlBorder,
    overflow: 'hidden',
  },
  fill: { height: '100%', backgroundColor: colors.teal },
  fillSevere: { backgroundColor: colors.severe },
  worst: { position: 'absolute', top: 0, bottom: 0, width: 2, backgroundColor: colors.ink },
});
