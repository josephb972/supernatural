import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import type { CheckIn, DayString, PainEntry } from '@/db/models';
import { painStrings } from '@/features/pain/strings';
import { formatClock, formatDayLong } from '@/lib/dates';
import { useRepositories } from '@/lib/repositories';
import { Button, Card, colors, painLabel, space, Text } from '@/ui';

import { insightStrings as t } from './strings';

type DayData = { day: DayString; checkIn: CheckIn | null; pain: PainEntry[] };

/** The entries an insight is based on, so she can check it against her own record. */
export function EvidenceScreen({
  title,
  days,
  onClose,
}: {
  title: string;
  days: readonly DayString[];
  onClose: () => void;
}) {
  const { checkIns, painEntries } = useRepositories();
  const [rows, setRows] = useState<DayData[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all(
      days.map(async (day) => ({
        day,
        checkIn: await checkIns.get(day),
        pain: await painEntries.listByDay(day),
      })),
    )
      .then((r) => {
        if (!cancelled) setRows(r);
      })
      .catch(() => {
        if (!cancelled) setRows([]);
      });
    return () => {
      cancelled = true;
    };
  }, [days, checkIns, painEntries]);

  const shown = (rows ?? []).filter((r) => r.checkIn || r.pain.length);
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text accessibilityRole="header" size="title" bold>
        {t.evidenceTitle}
      </Text>
      <Text tone="muted">{title}</Text>
      {rows && shown.length === 0 && <Text>{t.evidenceNone}</Text>}
      {shown.map((r) => (
        <Card key={r.day}>
          <Text accessibilityRole="header" bold>
            {formatDayLong(r.day)}
          </Text>
          {r.checkIn && (
            <Text>
              {t.checkInLine(
                r.checkIn.energy,
                r.checkIn.body,
                r.checkIn.mind,
                r.checkIn.sleepHours,
              )}
            </Text>
          )}
          {r.pain.map((p) => (
            <Text key={p.id}>
              {t.painLine(
                formatClock(p.occurredAt),
                p.regions.map((x) => painStrings.regions[x.region]).join(', '),
                p.strength,
                painLabel(p.strength),
              )}
              {p.note ? ` — “${p.note}”` : ''}
            </Text>
          ))}
        </Card>
      ))}
      <Button title={t.back} variant="secondary" onPress={onClose} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: space.xxl, gap: space.lg },
});
