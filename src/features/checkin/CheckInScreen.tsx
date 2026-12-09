import { useEffect, useState, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import type { CheckIn, Scale5 } from '@/db/models';
import { clearChoices } from '@/features/plan/state';
import { MODE_BUDGET, MODE_NAME, MODE_TEXT, modeForEnergy } from '@/features/plan/modes';
import { formatDayLong } from '@/lib/dates';
import { useRepositories, useToday } from '@/lib/repositories';
import { Button, Card, colors, ScalePills, space, SunScale, Text, type ScaleValue } from '@/ui';

import { checkInStrings as t } from './strings';

type Answers = { energy: Scale5; body: Scale5; mind: Scale5 };

/** Starting selection from the concept. Only saved when she taps a button. */
const DEFAULTS: Answers = { energy: 2, body: 2, mind: 3 };

const ROWS = [
  { key: 'energy', tone: 'teal' },
  { key: 'body', tone: 'teal' },
  { key: 'mind', tone: 'mind' },
] as const;

type Props = {
  /** Called after saving so the route can open the plan. */
  onDone: () => void;
  /** Shown at the top of the screen, e.g. the daily "is this still there?" question. */
  header?: ReactNode;
};

export function CheckInScreen({ onDone, header }: Props) {
  const repos = useRepositories();
  const { checkIns } = repos;
  const today = useToday();
  const [existing, setExisting] = useState<CheckIn | null>(null);
  const [answers, setAnswers] = useState<Answers>(DEFAULTS);
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    checkIns
      .get(today)
      .then((c) => {
        if (cancelled) return;
        if (c) {
          setExisting(c);
          setAnswers({ energy: c.energy, body: c.body, mind: c.mind });
        }
      })
      .catch(() => {
        if (!cancelled) setMessage(t.loadError);
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, [checkIns, today]);

  const mode = modeForEnergy(answers.energy);

  async function save(next: Answers) {
    if (saving) return;
    setSaving(true);
    setMessage(null);
    try {
      await checkIns.save({
        day: today,
        ...next,
        sleepHours: existing?.sleepHours ?? null,
        notes: existing?.notes ?? null,
      });
      await clearChoices(repos, today);
      onDone();
    } catch {
      setMessage(t.saveError);
    } finally {
      setSaving(false);
    }
  }

  if (!ready) return <View style={styles.screen} />;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {header}
      <Text size="caption" tone="muted">
        {formatDayLong(today)}
      </Text>
      <Text accessibilityRole="header" size="title" bold>
        {t.title}
      </Text>
      <Text tone="muted">{existing ? t.already : t.subtitle}</Text>

      {ROWS.map(({ key, tone }) => {
        const row = t.rows[key];
        return (
          <View key={key} style={styles.row}>
            <View>
              <Text size="large" bold>
                {row.title}
              </Text>
              <Text size="small" tone="muted">
                {row.hint}
              </Text>
            </View>
            <SunScale
              value={answers[key]}
              onChange={(v: ScaleValue) => setAnswers((a) => ({ ...a, [key]: v }))}
            />
            <ScalePills
              labels={row.labels}
              tone={tone}
              accessibilityLabel={row.title}
              value={answers[key]}
              onChange={(v: ScaleValue) => setAnswers((a) => ({ ...a, [key]: v }))}
            />
          </View>
        );
      })}

      <Card tone="accent" accessible accessibilityLabel={summaryLabel(mode)}>
        <Text size="small" tone="onTeal">
          {t.summaryHeading}
        </Text>
        <Text size="display" bold tone="onTeal">
          {MODE_NAME[mode]}
        </Text>
        <Text bold tone="onTeal">
          {t.points(MODE_BUDGET[mode])}
        </Text>
        <Text tone="onTeal">{MODE_TEXT[mode]}</Text>
      </Card>

      {message && (
        <Text accessibilityRole="alert" tone="severe" bold>
          {message}
        </Text>
      )}

      <Button
        title={existing ? t.update : t.build}
        disabled={saving}
        onPress={() => void save(answers)}
      />
      <Button
        title={t.flare}
        variant="quiet"
        disabled={saving}
        onPress={() => void save({ ...answers, energy: 1 })}
      />
    </ScrollView>
  );
}

function summaryLabel(mode: keyof typeof MODE_NAME): string {
  return `${t.summaryHeading} ${MODE_NAME[mode]}, ${t.points(MODE_BUDGET[mode])}. ${MODE_TEXT[mode]}`;
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: space.xxl, gap: space.lg },
  row: { gap: space.sm },
});
