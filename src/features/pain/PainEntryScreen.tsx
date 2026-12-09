import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import type { PainEntry } from '@/db/models';
import { CrisisNotice } from '@/features/safety/CrisisNotice';
import { mentionsSelfHarm } from '@/lib/crisis';
import { formatClock, formatDayLong } from '@/lib/dates';
import { useRepositories } from '@/lib/repositories';
import { Button, Card, colors, painLabel, space, Text } from '@/ui';

import { regionLabel } from './form';
import { historyStrings as h } from './historyStrings';
import { painStrings } from './strings';

type Props = {
  id: string;
  onClose: () => void;
  onEdit: (id: string) => void;
  /** Reload key: the route bumps it after an edit so the detail shows the new values. */
  reloadKey?: number;
};

/** Everything recorded for one pain entry, with Edit and a confirmed Delete. */
export function PainEntryScreen({ id, onClose, onEdit, reloadKey = 0 }: Props) {
  const { painEntries } = useRepositories();
  const [entry, setEntry] = useState<PainEntry | null | undefined>(undefined);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    painEntries
      .get(id)
      .then((e) => {
        if (!cancelled) setEntry(e);
      })
      .catch(() => {
        if (!cancelled) setEntry(null);
      });
    return () => {
      cancelled = true;
    };
  }, [id, painEntries, reloadKey]);

  async function remove() {
    try {
      await painEntries.delete(id);
      onClose();
    } catch {
      setError(true);
    }
  }

  if (entry === undefined) return <View style={styles.screen} />;
  if (entry === null) {
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        <Text accessibilityRole="header" size="title" bold>
          {h.detail.gone}
        </Text>
        <Button title={h.detail.back} variant="secondary" onPress={onClose} />
      </ScrollView>
    );
  }

  const d = h.detail;
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text accessibilityRole="header" size="title" bold>
        {d.title}
      </Text>

      <Card>
        <Field label={d.when}>
          {formatDayLong(entry.day)}, {formatClock(entry.occurredAt)}
        </Field>
        <Field label={d.strength}>{d.overall(entry.strength, painLabel(entry.strength))}</Field>
        <Field label={d.where}>
          {entry.regions.map((r) =>
            r.strength === null
              ? regionLabel(r.region)
              : d.place(regionLabel(r.region), r.strength),
          )}
        </Field>
        <Field label={d.feel}>{entry.types.map((k) => painStrings.types[k])}</Field>
        <Field label={d.duration}>
          {[
            entry.durationKind ? painStrings.durations[entry.durationKind] : null,
            entry.ongoing ? painStrings.duration.ongoing : null,
          ].filter((x): x is string => x !== null)}
        </Field>
        <Field label={d.triggers}>{entry.triggers.map((k) => painStrings.triggerLabels[k])}</Field>
        <Field label={d.mind}>
          {entry.mindState === null ? [] : [painStrings.mind.labels[entry.mindState - 1]!]}
        </Field>
        <Field label={d.note}>{entry.note ? [entry.note] : []}</Field>
      </Card>

      {mentionsSelfHarm(entry.note) && <CrisisNotice />}

      <Button title={d.edit} onPress={() => onEdit(id)} />
      {!confirming ? (
        <Button title={d.delete} variant="secondary" onPress={() => setConfirming(true)} />
      ) : (
        <Card>
          <Text accessibilityRole="alert" bold>
            {d.confirm}
          </Text>
          <Button title={d.confirmYes} variant="secondary" onPress={() => void remove()} />
          <Button title={d.confirmNo} onPress={() => setConfirming(false)} />
        </Card>
      )}
      {error && (
        <Text accessibilityRole="alert" tone="severe" bold>
          {d.deleteError}
        </Text>
      )}
      <Button title={d.back} variant="quiet" onPress={onClose} />
    </ScrollView>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  const items = Array.isArray(children) ? (children as React.ReactNode[]) : null;
  const empty = items !== null && items.length === 0;
  return (
    <View style={styles.field}>
      <Text accessibilityRole="header" size="small" tone="muted" bold>
        {label}
      </Text>
      {empty ? (
        <Text tone="muted">{h.detail.none}</Text>
      ) : items ? (
        items.map((x, i) => <Text key={i}>{x}</Text>)
      ) : (
        <Text>{children}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: space.xxl, gap: space.lg },
  field: { gap: space.xs },
});
