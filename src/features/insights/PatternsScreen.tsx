import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import type { DayString, PainEntry, PainEpisode } from '@/db/models';
import { addDays } from '@/lib/dates';
import { useRepositories, useToday } from '@/lib/repositories';
import { Button, Card, colors, SegmentedControl, space, Text } from '@/ui';

import { MoodStrip } from './MoodStrip';
import { PainByPlace } from './PainByPlace';
import { earliestStart } from './painEpisodes';
import { PainEnergyChart } from './PainEnergyChart';
import { computeInsights, type Insight } from './rules';
import { buildSeries, RANGE_DAYS, RANGE_LABEL, type Point, type Range } from './series';
import { insightStrings as t } from './strings';

const RANGES = (['7d', '30d', '90d'] as const).map((r) => ({ value: r, label: RANGE_LABEL[r] }));

type Loaded = {
  points: Point[];
  insights: Insight[];
  hasData: boolean;
  pain: PainEntry[];
  episodes: PainEpisode[];
  placePain: PainEntry[];
};

type Props = {
  /** Opens the entries behind an insight. */
  onOpenEvidence: (insight: Pick<Insight, 'title' | 'days'>) => void;
  /** Opens the pain diary (entries list, or the by-place trends). */
  onOpenDiary?: (view: 'diary' | 'areas') => void;
  /** Changes each time the tab is shown, so the data is read again. */
  refreshToken?: number;
};

export function PatternsScreen({ onOpenEvidence, onOpenDiary, refreshToken = 0 }: Props) {
  const repos = useRepositories();
  const today = useToday();
  const [range, setRange] = useState<Range>('7d');
  const [data, setData] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(
    async (r: Range) => {
      const from: DayString = addDays(today, -(RANGE_DAYS[r] - 1));
      const [aggregates, pain, plans, episodes] = await Promise.all([
        repos.stats.dailyAggregates(from, today),
        repos.painEntries.listBetween(from, today),
        repos.dayPlans.range(from, today),
        repos.painEpisodes.listOverlapping(from, today),
      ]);
      // Episodes that began before the range still need their daily strengths.
      const placePain = await repos.painEntries.listBetween(earliestStart(episodes, from), today);
      return {
        points: buildSeries(aggregates, today, r),
        insights: computeInsights({ aggregates, pain, plans }),
        hasData: aggregates.length > 0,
        pain,
        episodes,
        placePain,
      } satisfies Loaded;
    },
    [repos, today],
  );

  useEffect(() => {
    let cancelled = false;
    load(range)
      .then((d) => {
        if (!cancelled) {
          setData(d);
          setFailed(false);
        }
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [load, range, refreshToken]);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text accessibilityRole="header" size="title" bold>
        {t.title}
      </Text>
      <Text tone="muted">{t.subtitle}</Text>

      {onOpenDiary && (
        <View style={styles.diaryRow}>
          <Button title={t.diary} variant="secondary" onPress={() => onOpenDiary('diary')} />
          <Button title={t.diaryByPlace} variant="secondary" onPress={() => onOpenDiary('areas')} />
        </View>
      )}

      <SegmentedControl<Range>
        accessibilityLabel={t.rangeLabel}
        value={range}
        options={RANGES}
        onChange={(r) => {
          setFailed(false);
          setRange(r);
        }}
      />

      {failed && (
        <>
          <Text accessibilityRole="alert">{t.loadError}</Text>
          <Button
            title={t.retry}
            onPress={() => {
              setFailed(false);
              load(range)
                .then(setData)
                .catch(() => setFailed(true));
            }}
          />
        </>
      )}

      {data && !data.hasData && <Text tone="muted">{t.empty}</Text>}

      {data?.hasData && (
        <>
          <Card>
            <Text accessibilityRole="header" bold>
              {t.chartTitle}
            </Text>
            <PainEnergyChart points={data.points} range={range} />
          </Card>

          <Card>
            <Text accessibilityRole="header" bold>
              {t.moodTitle}
            </Text>
            <MoodStrip points={data.points} />
          </Card>
        </>
      )}

      {data && <PainByPlace episodes={data.episodes} entries={data.placePain} today={today} />}

      {data && (
        <>
          <Text accessibilityRole="header" size="large" bold>
            {t.noticedHeading}
          </Text>
          {data.insights.length === 0 ? (
            <Text tone="muted">{t.noticedNone}</Text>
          ) : (
            data.insights.map((i) => (
              <Card key={i.id}>
                <Text accessibilityRole="header" bold>
                  {i.title}
                </Text>
                <Text>{i.body}</Text>
                <Button
                  variant="secondary"
                  title={t.seeEntries}
                  accessibilityLabel={t.seeEntriesLabel(i.title)}
                  onPress={() => onOpenEvidence(i)}
                />
              </Card>
            ))
          )}
        </>
      )}

      <Text size="small" tone="muted">
        {t.summaryNote}
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  diaryRow: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  content: { padding: space.xxl, gap: space.lg },
});
