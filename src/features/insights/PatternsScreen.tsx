import { useCallback, useEffect, useState } from 'react';
import type { DayString } from '@/db/models';
import { addDays } from '@/lib/dates';
import { useRepositories, useToday } from '@/lib/repositories';
import { Button, Card, EmptyState, Screen, SegmentedControl, Text, TopAppBar } from '@/ui';

import { moodHeadline, painEnergyHeadline } from './headline';
import { MoodStrip } from './MoodStrip';
import { PainEnergyChart } from './PainEnergyChart';
import { computeInsights, type Insight } from './rules';
import { buildSeries, RANGE_DAYS, RANGE_LABEL, type Point, type Range } from './series';
import { insightStrings as t } from './strings';

const RANGES = (['7d', '30d', '90d'] as const).map((r) => ({ value: r, label: RANGE_LABEL[r] }));

type Loaded = { points: Point[]; insights: Insight[]; hasData: boolean };

type Props = {
  /** Opens the entries behind an insight. */
  onOpenEvidence: (insight: Pick<Insight, 'title' | 'days'>) => void;
  /** Gives the screen its floating Log pain button. */
  onLogPain?: () => void;
  /** Empty-state action: start a check-in. */
  onCheckIn?: () => void;
};

export function PatternsScreen({ onOpenEvidence, onLogPain, onCheckIn }: Props) {
  const repos = useRepositories();
  const today = useToday();
  const [range, setRange] = useState<Range>('7d');
  const [data, setData] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(
    async (r: Range) => {
      const from: DayString = addDays(today, -(RANGE_DAYS[r] - 1));
      const [aggregates, pain, plans] = await Promise.all([
        repos.stats.dailyAggregates(from, today),
        repos.painEntries.listBetween(from, today),
        repos.dayPlans.range(from, today),
      ]);
      return {
        points: buildSeries(aggregates, today, r),
        insights: computeInsights({ aggregates, pain, plans }),
        hasData: aggregates.length > 0,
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
  }, [load, range]);

  return (
    <Screen
      header={<TopAppBar title={t.title} />}
      fab={onLogPain ? { label: 'Log pain', icon: 'plus', onPress: onLogPain } : undefined}
    >
      <Text tone="muted">{t.subtitle}</Text>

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

      {data && !data.hasData && (
        <EmptyState
          title={t.emptyTitle}
          body={t.empty}
          actionLabel={onCheckIn ? t.emptyAction : undefined}
          onAction={onCheckIn}
        />
      )}

      {data?.hasData && (
        <>
          <Card tone="tonal">
            <Text accessibilityRole="header" bold>
              {t.chartTitle}
            </Text>
            <Text>{painEnergyHeadline(data.points, range)}</Text>
            <PainEnergyChart points={data.points} range={range} />
          </Card>

          <Card tone="tonal">
            <Text accessibilityRole="header" bold>
              {t.moodTitle}
            </Text>
            <Text>{moodHeadline(data.points, range)}</Text>
            <MoodStrip points={data.points} />
          </Card>
        </>
      )}

      {data && (
        <>
          <Text accessibilityRole="header" size="large" bold>
            {t.noticedHeading}
          </Text>
          {data.insights.length === 0 ? (
            <Text tone="muted">{t.noticedNone}</Text>
          ) : (
            data.insights.map((i) => (
              <Card key={i.id} tone="hero" container="mind">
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
    </Screen>
  );
}
