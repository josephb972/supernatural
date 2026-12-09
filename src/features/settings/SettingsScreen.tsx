import { useState } from 'react';
import { useCalendar } from '@/lib/calendar/context';
import { useFiles } from '@/lib/platform/context';
import { useNow, useRepositories } from '@/lib/repositories';
import { StyleSheet, Switch, View } from 'react-native';

import {
  Button,
  Card,
  ListItem,
  MIN_TOUCH,
  Screen,
  space,
  SectionHeader,
  SegmentedControl,
  Text,
  TopAppBar,
  useTheme,
  type ThemeMode,
} from '@/ui';

import { useNotifications } from '../reminders/context';
import {
  applyImport,
  eraseEverything,
  exportData,
  previewImport,
  type ImportPreview,
} from './dataTransfer';
import { useAppearance } from './appearance';
import { settingsStrings as t } from './strings';

type Props = {
  version: string;
  onOpenFeedback?: () => void;
  /** Opens the reminders screen. */
  onOpenReminders?: () => void;
  /** Closes the screen (back button in the app bar). */
  onClose?: () => void;
  /** Called after everything is erased so the app can restart its state. */
  onErased?: () => void;
};

type Msg = { text: string; tone: 'ok' | 'bad' } | null;

export function SettingsScreen({
  version,
  onOpenFeedback,
  onOpenReminders,
  onClose,
  onErased,
}: Props) {
  const repos = useRepositories();
  const now = useNow();
  const files = useFiles();
  const notifications = useNotifications();
  const calendar = useCalendar();
  const appearance = useAppearance();
  const { colors } = useTheme();
  const [msg, setMsg] = useState<Msg>(null);
  const [busy, setBusy] = useState(false);
  const [preview, setPreview] = useState<ImportPreview | null>(null);
  const [confirmErase, setConfirmErase] = useState(false);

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
    <Screen header={<TopAppBar title={t.title} onBack={onClose} />}>
      {appearance && (
        <>
          <SectionHeader title={t.appearance.heading} icon="themeAuto" />
          <Card>
            <SegmentedControl<ThemeMode>
              accessibilityLabel={t.appearance.themeLabel}
              value={appearance.mode}
              onChange={appearance.setMode}
              options={[
                { value: 'system', label: t.appearance.system },
                { value: 'light', label: t.appearance.light },
                { value: 'evening', label: t.appearance.evening },
              ]}
            />
            <Text size="small" tone="muted">
              {t.appearance.themeNote}
            </Text>
            <View style={local.switchRow}>
              <Text style={local.grow}>{t.appearance.haptics}</Text>
              <Switch
                accessibilityRole="switch"
                accessibilityLabel={t.appearance.haptics}
                value={appearance.haptics}
                onValueChange={appearance.setHaptics}
                trackColor={{ false: colors.controlBorder, true: colors.teal }}
                thumbColor={colors.surface}
              />
            </View>
          </Card>
        </>
      )}

      {onOpenReminders && (
        <>
          <SectionHeader title={t.reminders.heading} icon="bell" />
          <Card>
            <ListItem
              icon="bell"
              title={t.reminders.title}
              supporting={t.reminders.supporting}
              onPress={onOpenReminders}
            />
          </Card>
        </>
      )}

      <SectionHeader title={t.privacy.heading} icon="lock" />
      <Card>
        {t.privacy.points.map((p) => (
          <Text key={p}>{p}</Text>
        ))}
      </Card>

      <SectionHeader title={t.data.heading} icon="download" />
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

      <SectionHeader title={t.about.heading} icon="info" />
      <Text>{t.about.version(version)}</Text>
      {onOpenFeedback && (
        <Button variant="secondary" title={t.about.feedback} onPress={onOpenFeedback} />
      )}
    </Screen>
  );
}

const local = StyleSheet.create({
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: MIN_TOUCH },
  grow: { flex: 1 },
});
