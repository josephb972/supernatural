import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet } from 'react-native';

import { formatDate, formatDayLong } from '@/lib/dates';
import { usePdf } from '@/lib/platform/context';
import { useRepositories, useToday } from '@/lib/repositories';
import { Button, Card, colors, space, Text } from '@/ui';

import { loadSummaryData } from './data';
import { buildSummary, type Summary } from './summary';
import { summaryToHtml } from './summaryHtml';
import { passportStrings as p } from './strings';

const t = p.summary;

type Status = 'idle' | 'working' | 'done' | 'error';

/** Preview first, then share: nothing leaves the phone until she taps the button. */
export function SummaryScreen({ onClose }: { onClose: () => void }) {
  const repos = useRepositories();
  const today = useToday();
  const pdf = usePdf();
  const [summary, setSummary] = useState<Summary | null>(null);
  const [status, setStatus] = useState<Status>('idle');

  useEffect(() => {
    let cancelled = false;
    loadSummaryData(repos, today)
      .then((d) => {
        if (!cancelled) setSummary(buildSummary(d));
      })
      .catch(() => {
        if (!cancelled) setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [repos, today]);

  async function create() {
    if (!summary || !pdf || status === 'working') return;
    setStatus('working');
    try {
      const uri = await pdf.render(summaryToHtml(summary));
      await pdf.share(uri, t.shareTitle);
      setStatus('done');
    } catch {
      setStatus('error');
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text accessibilityRole="header" size="title" bold>
        {t.title}
      </Text>
      <Text tone="muted">{t.intro}</Text>

      {summary && (
        <>
          <Card>
            <Text bold>{summary.name || p.notAdded}</Text>
            <Text>{summary.dateOfBirth ? formatDate(summary.dateOfBirth) : p.notAdded}</Text>
            <Text tone="muted">{formatDayLong(summary.today)}</Text>
          </Card>
          <Block
            title="Conditions"
            lines={summary.conditions.shown.map(
              (c) => `${c.name} (${c.kind === 'mental' ? 'Mental' : 'Physical'})`,
            )}
          />
          <Block
            title={p.medication}
            lines={summary.medications.shown.map((m) =>
              [m.name, m.dose, m.scheduleNote].filter(Boolean).join(', '),
            )}
          />
          <Block title={p.allergies} lines={summary.allergies.shown.map((a) => a.substance)} />
          <Block
            title="Care team"
            lines={summary.clinicians.shown.map((c) =>
              [c.name, c.speciality].filter(Boolean).join(', '),
            )}
          />
          <Block
            title={t.pain}
            lines={
              summary.pain.entries
                ? [
                    `${summary.pain.entries} entries on ${summary.pain.days} days, highest ${summary.pain.highest} of 10`,
                    ...summary.pain.mostAffected.map((r) => `${r.label}: ${r.count}`),
                  ]
                : []
            }
          />
          <Block title={t.patterns} lines={summary.patterns} empty={t.noPatterns} />
          <Block title={t.questions} lines={summary.questions.shown} />
        </>
      )}

      {status === 'working' && <Text accessibilityLiveRegion="polite">{t.working}</Text>}
      {status === 'done' && (
        <Text accessibilityRole="alert" bold tone="teal">
          {t.done}
        </Text>
      )}
      {status === 'error' && (
        <Text accessibilityRole="alert" tone="severe" bold>
          {t.error}
        </Text>
      )}
      {!pdf && <Text tone="muted">{t.unavailable}</Text>}

      {summary && pdf && (
        <Button title={t.create} disabled={status === 'working'} onPress={() => void create()} />
      )}
      <Button title={t.close} variant="quiet" onPress={onClose} />
    </ScrollView>
  );
}

function Block({ title, lines, empty }: { title: string; lines: string[]; empty?: string }) {
  return (
    <Card>
      <Text accessibilityRole="header" bold>
        {title}
      </Text>
      {lines.length === 0 ? (
        <Text tone="muted">{empty ?? p.noneYet}</Text>
      ) : (
        lines.map((l, i) => <Text key={`${i}-${l}`}>{l}</Text>)
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: space.xxl, gap: space.lg },
});
