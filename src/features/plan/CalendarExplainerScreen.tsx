import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { useCalendar } from '@/lib/calendar/context';
import { useRepositories } from '@/lib/repositories';
import { Button, Card, colors, space, Text } from '@/ui';

import { setChoice } from './calendarSync';
import { calendarStrings as t } from './strings';

type Outcome = 'allowed' | 'declined' | 'unavailable' | 'error' | null;

/** Shown before the system prompt, so the permission is never a surprise. */
export function CalendarExplainerScreen({ onDone }: { onDone: () => void }) {
  const repos = useRepositories();
  const port = useCalendar();
  const [outcome, setOutcome] = useState<Outcome>(port ? null : 'unavailable');
  const [busy, setBusy] = useState(false);

  async function allow() {
    if (!port || busy) return;
    setBusy(true);
    try {
      const a = await port.requestAccess();
      await setChoice(repos, a === 'granted' ? 'allowed' : 'declined');
      setOutcome(a === 'granted' ? 'allowed' : 'declined');
    } catch {
      setOutcome('error');
    } finally {
      setBusy(false);
    }
  }

  async function notNow() {
    try {
      await setChoice(repos, 'declined');
    } catch {
      // Not saving the choice is harmless: we simply ask again next time.
    }
    onDone();
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text accessibilityRole="header" size="title" bold>
        {t.title}
      </Text>
      <Text tone="muted">{t.optional}</Text>

      {t.points.map((p) => (
        <Card key={p.heading}>
          <Text accessibilityRole="header" bold>
            {p.heading}
          </Text>
          <Text>{p.body}</Text>
        </Card>
      ))}

      {outcome === null && (
        <View style={styles.actions}>
          <Button title={t.allow} disabled={busy} onPress={() => void allow()} />
          <Button title={t.notNow} variant="quiet" onPress={() => void notNow()} />
        </View>
      )}

      {outcome !== null && (
        <View style={styles.actions}>
          <Text accessibilityRole="alert" bold tone="teal">
            {t.result[outcome]}
          </Text>
          <Button title={t.done} onPress={onDone} />
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: space.xxl, gap: space.lg },
  actions: { gap: space.md },
});
