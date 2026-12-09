import { useEffect, useState } from 'react';
import { ScrollView, View } from 'react-native';

import type { Medication } from '@/db/models';
import { useNow, useRepositories } from '@/lib/repositories';
import { Button, space, Text, makeStyles } from '@/ui';

import { BigButton } from './BigButton';
import { UrgentHelpCard } from './UrgentHelpCard';
import { breathingPhase, formatCountdown } from './rules';
import { flareStrings as t } from './strings';

type Mode = 'menu' | 'medication' | 'rest' | 'breathe';

type Props = {
  onLogPain: () => void;
  onLeave: () => void;
};

/** Three huge buttons, a breathing exercise, and help if needed. Nothing else. */
export function FlareHome({ onLogPain, onLeave }: Props) {
  const styles = useStyles();
  const [mode, setMode] = useState<Mode>('menu');
  const back = () => setMode('menu');
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {mode === 'menu' && (
        <>
          <Text size="large" bold>
            {t.on}
          </Text>
          <BigButton title={t.buttons.pain} onPress={onLogPain} />
          <BigButton title={t.buttons.medication} onPress={() => setMode('medication')} />
          <BigButton title={t.buttons.rest} onPress={() => setMode('rest')} />
          <Button
            title={t.buttons.breathe}
            variant="secondary"
            onPress={() => setMode('breathe')}
          />
          <UrgentHelpCard />
          <Button title={t.exit} variant="quiet" onPress={onLeave} />
        </>
      )}
      {mode === 'medication' && <MedicationPicker onBack={back} />}
      {mode === 'rest' && <RestTimer onBack={back} />}
      {mode === 'breathe' && <Breathing onBack={back} />}
    </ScrollView>
  );
}

export function MedicationPicker({ onBack }: { onBack: () => void }) {
  const repos = useRepositories();
  const [meds, setMeds] = useState<Medication[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    repos.medications
      .list()
      .then((m) => {
        if (!cancelled) setMeds(m.filter((x) => x.active));
      })
      .catch(() => {
        if (!cancelled) setMeds([]);
      });
    return () => {
      cancelled = true;
    };
  }, [repos]);

  async function took(m: Medication) {
    try {
      await repos.medicationLog.record({ medicationId: m.id, status: 'taken' });
      setMessage(t.medication.recorded(m.name));
    } catch {
      setMessage(t.medication.error);
    }
  }

  return (
    <>
      <Text accessibilityRole="header" size="title" bold>
        {t.medication.heading}
      </Text>
      <Text size="small" tone="muted">
        {t.medication.note}
      </Text>
      {meds?.length === 0 && <Text>{t.medication.none}</Text>}
      {meds?.map((m) => (
        <BigButton key={m.id} title={t.medication.taken(m.name)} onPress={() => void took(m)} />
      ))}
      {message && (
        <Text
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          size="large"
          bold
          tone="teal"
        >
          {message}
        </Text>
      )}
      <Button title={t.medication.back} variant="secondary" onPress={onBack} />
    </>
  );
}

const REST_CHOICES = [10, 20, 30] as const;
const TICK_MS = 1000;

export function RestTimer({ onBack }: { onBack: () => void }) {
  const styles = useStyles();
  const now = useNow();
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [clock, setClock] = useState(() => now());
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (endsAt === null) return;
    const id = setInterval(() => {
      const n = now();
      setClock(n);
      if (n >= endsAt) {
        setDone(true);
        setEndsAt(null);
      }
    }, TICK_MS);
    return () => clearInterval(id);
  }, [endsAt, now]);

  const start = (min: number) => {
    const n = now();
    setClock(n);
    setDone(false);
    setEndsAt(n + min * 60_000);
  };

  return (
    <>
      <Text accessibilityRole="header" size="title" bold>
        {t.rest.heading}
      </Text>
      {endsAt === null ? (
        <>
          {done ? (
            <Text accessibilityRole="alert" size="large" bold tone="teal">
              {t.rest.done}
            </Text>
          ) : (
            <Text>{t.rest.choose}</Text>
          )}
          {REST_CHOICES.map((m) => (
            <BigButton key={m} title={t.rest.minutes(m)} onPress={() => start(m)} />
          ))}
        </>
      ) : (
        <>
          <Text
            accessibilityLabel={t.rest.left(formatCountdown(endsAt - clock))}
            size="display"
            bold
            style={styles.center}
          >
            {formatCountdown(endsAt - clock)}
          </Text>
          <BigButton title={t.rest.stop} onPress={() => setEndsAt(null)} />
        </>
      )}
      <Button title={t.rest.back} variant="secondary" onPress={onBack} />
    </>
  );
}

function Breathing({ onBack }: { onBack: () => void }) {
  const styles = useStyles();
  const now = useNow();
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [clock, setClock] = useState(() => now());

  useEffect(() => {
    if (startedAt === null) return;
    const id = setInterval(() => setClock(now()), TICK_MS);
    return () => clearInterval(id);
  }, [startedAt, now]);

  const phase = startedAt === null ? null : breathingPhase((clock - startedAt) / 1000);
  return (
    <>
      <Text accessibilityRole="header" size="title" bold>
        {t.breathe.heading}
      </Text>
      {phase === null ? (
        <>
          <Text>{t.breathe.intro}</Text>
          <BigButton
            title={t.breathe.start}
            onPress={() => {
              const n = now();
              setClock(n);
              setStartedAt(n);
            }}
          />
        </>
      ) : (
        <>
          <View accessible accessibilityLabel={phase.label} accessibilityLiveRegion="polite">
            <Text size="display" bold style={styles.center}>
              {phase.label}
            </Text>
          </View>
          <Text
            size="title"
            tone="muted"
            style={styles.center}
            importantForAccessibility="no-hide-descendants"
          >
            {String(phase.remaining)}
          </Text>
          <BigButton title={t.breathe.stop} onPress={() => setStartedAt(null)} />
        </>
      )}
      <Button title={t.breathe.back} variant="secondary" onPress={onBack} />
    </>
  );
}

const useStyles = makeStyles((c) => ({
  screen: { flex: 1, backgroundColor: c.background },
  content: { padding: space.xxl, gap: space.lg },
  center: { textAlign: 'center' },
}));
