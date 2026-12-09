import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import type { CheckIn, Scale5 } from '@/db/models';
import { clearChoices } from '@/features/plan/state';
import { MODE_BUDGET, MODE_NAME, MODE_TEXT, modeForEnergy } from '@/features/plan/modes';
import { formatDayLong } from '@/lib/dates';
import { useRepositories, useToday } from '@/lib/repositories';
import {
  Button,
  hapticSaved,
  Card,
  layout,
  makeStyles,
  radius,
  ScalePills,
  Screen,
  space,
  SunScale,
  Text,
  TopAppBar,
  type ScaleValue,
} from '@/ui';

import { checkInStrings as t } from './strings';

type Answers = { energy: Scale5; body: Scale5; mind: Scale5 };

/** Starting selection from the concept. Only saved when she builds her day. */
const DEFAULTS: Answers = { energy: 2, body: 2, mind: 3 };

const STEPS = [
  { key: 'energy', tone: 'teal' },
  { key: 'body', tone: 'teal' },
  { key: 'mind', tone: 'mind' },
] as const;

const DOT = 10;
const DOT_ON = 14;

type Props = {
  /** Called after saving so the route can open the plan. */
  onDone: () => void;
  /** Closes the check-in without saving (the back button on the first question). */
  onClose?: () => void;
};

const useStyles = makeStyles((c) => ({
  dot: {
    width: DOT,
    height: DOT,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: c.tealText,
  },
  dotOn: { width: DOT_ON, height: DOT_ON, backgroundColor: c.tealText },
  bar: { padding: layout.screen, gap: space.sm, backgroundColor: c.background },
}));

const local = StyleSheet.create({
  dots: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  progress: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  actions: { flexDirection: 'row', gap: space.md },
  grow: { flex: 1 },
  grow2: { flex: 2 },
  head: { gap: space.xs },
});

/** The check-in: one question at a time (Energy, Body, Mind), then Build my day. */
export function CheckInScreen({ onDone, onClose }: Props) {
  const styles = useStyles();
  const repos = useRepositories();
  const { checkIns } = repos;
  const today = useToday();
  const [existing, setExisting] = useState<CheckIn | null>(null);
  const [answers, setAnswers] = useState<Answers>(DEFAULTS);
  const [ready, setReady] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [step, setStep] = useState(0);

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
  const last = step === STEPS.length - 1;
  const current = STEPS[step]!;
  const row = t.rows[current.key];
  const value = answers[current.key];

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
      hapticSaved();
      onDone();
    } catch {
      setMessage(t.saveError);
    } finally {
      setSaving(false);
    }
  }

  if (!ready) return <Screen scroll={false}>{null}</Screen>;

  // From the second question on, the big Back button below is the only back control.
  const onBack = step > 0 ? undefined : onClose;

  return (
    <Screen
      header={<TopAppBar eyebrow={formatDayLong(today)} title={t.title} onBack={onBack} />}
      footer={
        <View style={styles.bar}>
          <View style={local.actions}>
            {step > 0 && (
              <View style={local.grow}>
                <Button title={t.back} variant="secondary" onPress={() => setStep(step - 1)} />
              </View>
            )}
            <View style={step > 0 ? local.grow2 : local.grow}>
              <Button
                title={last ? (existing ? t.update : t.build) : t.next}
                disabled={saving}
                onPress={() => (last ? void save(answers) : setStep(step + 1))}
              />
            </View>
          </View>
          <Button
            title={last ? t.skipAndBuild : t.skip}
            accessibilityLabel={last ? t.skipAndBuild : t.skipLabel}
            variant="quiet"
            disabled={saving}
            onPress={() => (last ? void save(answers) : setStep(step + 1))}
          />
          {step === 0 && (
            <Button
              title={t.flare}
              variant="quiet"
              disabled={saving}
              onPress={() => void save({ ...answers, energy: 1 })}
            />
          )}
        </View>
      }
    >
      <Text tone="muted">{existing ? t.already : t.subtitle}</Text>

      <View
        accessible
        accessibilityLabel={t.stepLabel(step + 1, STEPS.length, row.title)}
        style={local.progress}
      >
        <Text bold tone="teal">
          {t.stepOf(step + 1, STEPS.length)}
        </Text>
        <View style={local.dots} importantForAccessibility="no-hide-descendants">
          {STEPS.map((s, i) => (
            <View key={s.key} style={[styles.dot, i === step && styles.dotOn]} />
          ))}
        </View>
      </View>

      <View style={local.head}>
        <Text variant="headline" accessibilityRole="header">
          {row.title}
        </Text>
        <Text tone="muted">{row.hint}</Text>
      </View>

      <View accessible={false} style={local.head}>
        <Text variant="display" tone={current.tone === 'mind' ? 'mind' : 'teal'}>
          {row.labels[value - 1]}
        </Text>
        <Text tone="muted">{t.scoreOf(value)}</Text>
      </View>

      <SunScale
        value={value}
        onChange={(v: ScaleValue) => setAnswers((a) => ({ ...a, [current.key]: v }))}
      />
      <ScalePills
        labels={row.labels}
        tone={current.tone}
        accessibilityLabel={row.title}
        value={value}
        onChange={(v: ScaleValue) => setAnswers((a) => ({ ...a, [current.key]: v }))}
      />

      {last && (
        <Card
          tone="hero"
          accessible
          accessibilityLabel={`${t.summaryHeading} ${MODE_NAME[mode]}, ${t.points(MODE_BUDGET[mode])}. ${MODE_TEXT[mode]}`}
        >
          <Text variant="caption" tone="onTealContainer">
            {t.summaryHeading}
          </Text>
          <Text variant="display" tone="onTealContainer">
            {MODE_NAME[mode]}
          </Text>
          <Text bold tone="onTealContainer">
            {t.points(MODE_BUDGET[mode])}
          </Text>
          <Text tone="onTealContainer">{MODE_TEXT[mode]}</Text>
        </Card>
      )}

      {message && (
        <Text accessibilityRole="alert" tone="severe" bold>
          {message}
        </Text>
      )}
    </Screen>
  );
}
