import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Switch, View } from 'react-native';

import { useCalendar } from '@/lib/calendar/context';
import { useFiles } from '@/lib/platform/context';
import { useNow, useRepositories } from '@/lib/repositories';
import { isFlareActive } from '@/features/flare/store';
import { setFlareMode } from '@/features/flare/mode';
import { Button, Card, colors, MIN_TOUCH, space, Text } from '@/ui';

import { useNotifications } from '../reminders/context';
import {
  applyImport,
  eraseEverything,
  exportData,
  previewImport,
  type ImportPreview,
} from './dataTransfer';
import { settingsStrings as t } from './strings';

type Props = {
  version: string;
  onOpenFeedback?: () => void;
  /** Called after everything is erased so the app can restart its state. */
  onErased?: () => void;
};

type Msg = { text: string; tone: 'ok' | 'bad' } | null;

export function SettingsScreen({ version, onOpenFeedback, onErased }: Props) {
  const repos = useRepositories();
  const now = useNow();
  const files = useFiles();
  const notifications = useNotifications();
  const calendar = useCalendar();
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [confirmErase, setConfirmErase] = useState(false);
  const [flare, setFlare] = useState(false);
  const [flareError, setFlareError] = useState(false);

  useEffect(() => {
    let cancelled = false;
    isFlareActive(repos)
      .then((on) => {
        if (!cancelled) setFlare(on);
      })
      .catch(() => null);
    return () => {
      cancelled = true;
    };
  }, [repos]);

  async function toggleFlare(on: boolean) {
    setFlare(on);
    setFlareError(false);
    try {
      await setFlareMode(repos, notifications, now(), on);
    } catch {
      setFlare(!on);
      setFlareError(true);
    }
  }

  async function run(fn: () => Promise<Msg>) {
    if (busy) return;
    setBusy(true);
    setMsg(null);
    try {
      setMsg(await fn());
    } finally {
      setBusy(false);
    }
  }

  const doExport = () =>
    run(async () => {
      try {
        await exportData(repos, files!, now());
        return { text: t.data.exported, tone: 'ok' };
      } catch {
        return { text: t.data.exportError, tone: 'bad' };
      }
    });

  const choose = () =>
    run(async () => {
      try {
        const text = await files!.pickJson();
        if (text === null) return { text: t.data.importNone, tone: 'ok' };
        setPreview(await previewImport(repos, text));
        return null;
      } catch (e) {
        return {
          text:
            e instanceof Error && e.name === 'ValidationError'
              ? `${e.message} Nothing was changed.`
              : t.data.importError,
          tone: 'bad',
        };
      }
    });

  const confirmImport = () =>
    run(async () => {
      try {
        await applyImport(repos, preview!);
        setPreview(null);
        return { text: t.data.imported, tone: 'ok' };
      } catch (e) {
        setPreview(null);
        return {
          text:
            e instanceof Error && e.name === 'ValidationError'
              ? `${e.message} Nothing was changed.`
              : t.data.importError,
          tone: 'bad',
        };
      }
    });

  const erase = () =>
    run(async () => {
      try {
        await eraseEverything(repos, { notifications, calendar, files });
        setConfirmErase(false);
        onErased?.();
        return { text: t.data.erased, tone: 'ok' };
      } catch {
        return { text: t.data.eraseError, tone: 'bad' };
      }
    });

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text accessibilityRole="header" size="title" bold>
        {t.title}
      </Text>

      <Card>
        <Text accessibilityRole="header" bold>
          {t.flare.heading}
        </Text>
        <Text>{t.flare.body}</Text>
        <View style={styles.switchRow}>
          <Text bold style={styles.grow}>
            {t.flare.label}
          </Text>
          <Switch
            accessibilityRole="switch"
            accessibilityLabel={t.flare.label}
            value={flare}
            onValueChange={(v) => void toggleFlare(v)}
            trackColor={{ false: colors.controlBorder, true: colors.teal }}
            thumbColor={colors.surface}
          />
        </View>
        {flareError && (
          <Text accessibilityRole="alert" tone="severe" bold>
            {t.flare.error}
          </Text>
        )}
      </Card>

      <Card>
        <Text accessibilityRole="header" bold>
          {t.privacy.heading}
        </Text>
        {t.privacy.points.map((p) => (
          <Text key={p}>{p}</Text>
        ))}
      </Card>

      <Text accessibilityRole="header" size="large" bold>
        {t.data.heading}
      </Text>
      {!files && <Text tone="muted">{t.data.unavailable}</Text>}

      <Card>
        <Text bold>{t.data.exportTitle}</Text>
        <Text>{t.data.exportBody}</Text>
        {files && (
          <Button title={t.data.exportTitle} disabled={busy} onPress={() => void doExport()} />
        )}
        <Text size="small" tone="muted">
          {t.data.backupNote}
        </Text>
      </Card>

      <Card>
        <Text bold>{t.data.importTitle}</Text>
        <Text>{t.data.importBody}</Text>
        {files && !preview && (
          <Button
            variant="secondary"
            title={t.data.importPick}
            disabled={busy}
            onPress={() => void choose()}
          />
        )}
        {preview && (
          <>
            <Text accessibilityRole="header" bold>
              {t.data.importConfirmHeading}
            </Text>
            {preview.lines.length === 0 ? (
              <Text>Nothing yet (an empty export).</Text>
            ) : (
              preview.lines.map((l) => <Text key={l}>{l}</Text>)
            )}
            <Text bold>{t.data.importConfirmWarn}</Text>
            <Button title={t.data.importYes} disabled={busy} onPress={() => void confirmImport()} />
            <Button title={t.data.importNo} variant="quiet" onPress={() => setPreview(null)} />
          </>
        )}
      </Card>

      <Card>
        <Text bold>{t.data.eraseTitle}</Text>
        <Text>{t.data.eraseBody}</Text>
        {!confirmErase ? (
          <Button
            variant="secondary"
            title={t.data.eraseTitle}
            onPress={() => setConfirmErase(true)}
          />
        ) : (
          <>
            <Text accessibilityRole="alert" bold>
              {t.data.eraseAsk}
            </Text>
            <Button
              title={t.data.eraseYes}
              variant="secondary"
              disabled={busy}
              onPress={() => void erase()}
            />
            <Button title={t.data.eraseNo} variant="quiet" onPress={() => setConfirmErase(false)} />
          </>
        )}
      </Card>

      {msg && (
        <Text
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          bold
          tone={msg.tone === 'ok' ? 'teal' : 'severe'}
        >
          {msg.text}
        </Text>
      )}

      <Text accessibilityRole="header" size="large" bold>
        {t.about.heading}
      </Text>
      <Text>{t.about.version(version)}</Text>
      {onOpenFeedback && (
        <Button variant="secondary" title={t.about.feedback} onPress={onOpenFeedback} />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: space.xxl, gap: space.lg },
  switchRow: { flexDirection: 'row', alignItems: 'center', minHeight: MIN_TOUCH, gap: space.md },
  grow: { flex: 1 },
});
