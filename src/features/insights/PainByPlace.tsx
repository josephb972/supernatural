import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { DayString, PainEntry, PainEpisode } from '@/db/models';
import { painStrings } from '@/features/pain/strings';
import { daysBetween, formatDayLong } from '@/lib/dates';
import { Button, Card, colors, painLabel, radius, space, Text } from '@/ui';

import { summarizePlaces, type EpisodeSummary } from './painEpisodes';
import { insightStrings as t } from './strings';

const BAR_HEIGHT = 12;
const SEVERE_FROM = 7;
const s = t.byPlace;

const range = (e: EpisodeSummary) =>
  s.episodeLine(
    formatDayLong(e.startedDay),
    e.endedDay ? formatDayLong(e.endedDay) : null,
    s.daysOf(e.days),
    e.peak,
  );

/** Pain grouped by place, counted in days from first log until "it has gone". */
export function PainByPlace({
  episodes,
  entries,
  today,
}: {
  episodes: readonly PainEpisode[];
  entries: readonly PainEntry[];
  today: DayString;
}) {
  const places = useMemo(
    () => summarizePlaces(episodes, entries, today),
    [episodes, entries, today],
  );
  const [open, setOpen] = useState<string | null>(null);

  return (
    <>
      <Text accessibilityRole="header" size="large" bold>
        {s.heading}
      </Text>
      <Text tone="muted">{s.intro}</Text>
      {places.length === 0 && <Text tone="muted">{s.none}</Text>}
      {places.map((p) => {
        const place = painStrings.regions[p.region];
        const isOpen = open === p.region;
        return (
          <Card key={p.region}>
            <View style={styles.between}>
              <Text accessibilityRole="header" bold>
                {place}
              </Text>
              <Text bold>{s.episodes(p.episodes.length)}</Text>
            </View>
            {p.open && <Text bold>{s.nowOpen(p.open.days)}</Text>}
            <Text>{s.longest(s.daysOf(p.longestDays))}</Text>
            <Text>{p.usualDays === null ? s.usualNone : s.usual(s.daysOf(p.usualDays))}</Text>
            <Text>{s.peak(p.peak, painLabel(p.peak))}</Text>
            <Button
              variant="quiet"
              title={isOpen ? s.hide : s.show}
              accessibilityLabel={isOpen ? s.hideLabel(place) : s.showLabel(place)}
              onPress={() => setOpen(isOpen ? null : p.region)}
            />
            {isOpen &&
              p.episodes.map((e) => (
                <View key={e.id} style={styles.episode}>
                  <Text bold size="small">
                    {range(e)}
                  </Text>
                  {e.daily.length === 0 && <Text size="small">{s.noStrength}</Text>}
                  {e.daily.map((d) => (
                    <View key={d.day} style={styles.dayRow}>
                      <Text size="small" style={styles.dayText}>
                        {s.dayLine(
                          daysBetween(e.startedDay, d.day) + 1,
                          d.strength,
                          painLabel(d.strength),
                        )}
                      </Text>
                      <View
                        accessible
                        accessibilityRole="progressbar"
                        accessibilityLabel={s.dayLine(
                          daysBetween(e.startedDay, d.day) + 1,
                          d.strength,
                          painLabel(d.strength),
                        )}
                        accessibilityValue={{ min: 0, max: 10, now: d.strength }}
                        style={styles.track}
                      >
                        <View
                          style={[
                            styles.fill,
                            d.strength >= SEVERE_FROM && styles.fillSevere,
                            { width: `${Math.min(100, d.strength * 10)}%` },
                          ]}
                        />
                      </View>
                    </View>
                  ))}
                </View>
              ))}
          </Card>
        );
      })}
    </>
  );
}

const styles = StyleSheet.create({
  between: { flexDirection: 'row', justifyContent: 'space-between', gap: space.md },
  episode: { gap: space.xs, paddingTop: space.sm },
  dayRow: { gap: space.xs },
  dayText: { flexShrink: 1 },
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
});
