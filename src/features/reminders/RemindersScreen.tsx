import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';

import type { Medication } from '@/db/models';
import { formatDayLong, localDay } from '@/lib/dates';
import { useNow, useRepositories } from '@/lib/repositories';
import { Button, Card, colors, fontFamily, fontSize, MIN_TOUCH, radius, space, Text } from '@/ui';

import { isFlareActive } from '../flare/store';
import { useNotifications } from './context';
import {
  DEFAULT_CONFIG,
  MAX_PER_DAY_LIMIT,
  MAX_TIMES_PER_MED,
  parseTime,
  quietActive,
  quietFor,
  type Quiet,
  type ReminderConfig,
} from './model';
import type { NotifyAccess } from './ports';
import { syncReminders } from './service';
import { loadConfig, loadQuiet, saveConfig, saveQuiet } from './store';
import { reminderStrings as t } from './strings';

export function RemindersScreen() {
  const repos = useRepositories();
  const port = useNotifications();
  const now = useNow();
  const [config, setConfig] = useState<ReminderConfig>(DEFAULT_CONFIG);
  const [quiet, setQuiet] = useState<Quiet>({ kind: 'off' });
  const [meds, setMeds] = useState<Medication[]>([]);
  const [access, setAccess] = useState<NotifyAccess>('undetermined');
  const [dropped, setDropped] = useState(0);
  const [flare, setFlare] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);

  const resync = useCallback(async () => {
    if (!port) return;
    const plan = await syncReminders(repos, port, now());
    setDropped(plan?.dropped.length ?? 0);
  }, [repos, port, now]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [c, q, m, f, a] = await Promise.all([
        loadConfig(repos),
        loadQuiet(repos),
        repos.medications.list(),
        isFlareActive(repos),
        port ? port.access() : Promise.resolve<NotifyAccess>('denied'),
      ]);
      if (cancelled) return;
      setConfig(c);
      setQuiet(q);
      setMeds(m.filter((x) => x.active));
      setFlare(f);
      setAccess(a);
      if (port && a === 'granted') {
        const plan = await syncReminders(repos, port, now());
        if (!cancelled) setDropped(plan?.dropped.length ?? 0);
      }
    })().catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [repos, port, now]);

  async function update(next: ReminderConfig) {
    setConfig(next);
    await saveConfig(repos, next);
    await resync();
  }

  async function changeQuiet(q: Quiet) {
    setQuiet(q);
    await saveQuiet(repos, q);
    await resync();
  }

  async function allow() {
    if (!port) return;
    const a = await port.requestAccess();
    setAccess(a);
    if (a === 'granted') await resync();
  }

  function addTime(medId: string) {
    const time = (drafts[medId] ?? '').trim();
    if (!parseTime(time)) {
      setMessage(t.badTime);
      return;
    }
    const cur = config.medication[medId] ?? [];
    if (cur.length >= MAX_TIMES_PER_MED) {
      setMessage(t.medication.tooMany);
      return;
    }
    setMessage(null);
    setDrafts((d) => ({ ...d, [medId]: '' }));
    void update({
      ...config,
      medication: { ...config.medication, [medId]: [...new Set([...cur, time])].sort() },
    });
  }

  function removeTime(medId: string, time: string) {
    const rest = (config.medication[medId] ?? []).filter((x) => x !== time);
    const medication = { ...config.medication };
    if (rest.length) medication[medId] = rest;
    else delete medication[medId];
    void update({ ...config, medication });
  }

  const paused = quietActive(quiet, now());

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text accessibilityRole="header" size="title" bold>
        {t.title}
      </Text>
      <Text tone="muted">{t.subtitle}</Text>

      {access !== 'granted' && (
        <Card>
          <Text>{access === 'denied' || !port ? t.denied : t.allowBody}</Text>
          {port && access !== 'denied' && <Button title={t.allow} onPress={() => void allow()} />}
        </Card>
      )}

      <Card>
        <Text accessibilityRole="header" bold>
          {t.quiet.heading}
        </Text>
        <Text accessibilityLiveRegion="polite">
          {paused
            ? quiet.kind === 'until'
              ? t.quiet.on(`until ${formatDayLong(localDay(quiet.until))}`)
              : t.quiet.onForever
            : t.quiet.off}
        </Text>
        {paused ? (
          <Button title={t.quiet.resume} onPress={() => void changeQuiet({ kind: 'off' })} />
        ) : (
          <>
            <Button
              variant="secondary"
              title={t.quiet.day1}
              onPress={() => void changeQuiet(quietFor(1, now()))}
            />
            <Button
              variant="secondary"
              title={t.quiet.day3}
              onPress={() => void changeQuiet(quietFor(3, now()))}
            />
            <Button
              variant="secondary"
              title={t.quiet.forever}
              onPress={() => void changeQuiet({ kind: 'indefinite' })}
            />
          </>
        )}
      </Card>

      {flare && <Text tone="muted">{t.flareNote}</Text>}

      {(['morning', 'evening'] as const).map((k) => (
        <Card key={k}>
          <Text accessibilityRole="header" bold>
            {t[k].heading}
          </Text>
          <View style={styles.switchRow}>
            <Text style={styles.grow}>{t[k].label}</Text>
            <Switch
              accessibilityRole="switch"
              accessibilityLabel={t[k].label}
              value={config[k].on}
              onValueChange={(on) => void update({ ...config, [k]: { ...config[k], on } })}
              trackColor={{ false: colors.controlBorder, true: colors.teal }}
              thumbColor={colors.surface}
            />
          </View>
          {config[k].on && (
            <TimeField
              label={`${t[k].heading}: ${t.time}`}
              value={config[k].time}
              onCommit={(time) => {
                if (!parseTime(time)) return setMessage(t.badTime);
                setMessage(null);
                void update({ ...config, [k]: { ...config[k], time } });
              }}
            />
          )}
        </Card>
      ))}

      <Text accessibilityRole="header" size="large" bold>
        {t.medication.heading}
      </Text>
      <Text size="small" tone="muted">
        {t.medication.note}
      </Text>
      {meds.length === 0 && <Text tone="muted">{t.medication.none}</Text>}
      {meds.map((m) => (
        <Card key={m.id}>
          <Text bold>{m.name}</Text>
          {(config.medication[m.id] ?? []).length === 0 && (
            <Text tone="muted">{t.medication.noTimes}</Text>
          )}
          {(config.medication[m.id] ?? []).map((time) => (
            <View key={time} style={styles.switchRow}>
              <Text style={styles.grow}>{time}</Text>
              <Button
                variant="quiet"
                title="Remove"
                accessibilityLabel={t.medication.remove(m.name, time)}
                onPress={() => removeTime(m.id, time)}
              />
            </View>
          ))}
          <TextInput
            value={drafts[m.id] ?? ''}
            onChangeText={(v) => setDrafts((d) => ({ ...d, [m.id]: v }))}
            accessibilityLabel={`${t.time} for ${m.name}`}
            placeholder="08:30"
            placeholderTextColor={colors.muted}
            keyboardType="numbers-and-punctuation"
            style={styles.input}
            maxFontSizeMultiplier={2}
          />
          <Button
            variant="secondary"
            title={t.medication.add}
            accessibilityLabel={t.medication.addFor(m.name)}
            onPress={() => addTime(m.id)}
          />
        </Card>
      ))}

      <Card>
        <Text accessibilityRole="header" bold>
          {t.limit.heading}
        </Text>
        <Text accessibilityLiveRegion="polite">{t.limit.value(config.maxPerDay)}</Text>
        <View style={styles.switchRow}>
          <Button
            variant="secondary"
            title="−"
            accessibilityLabel={t.limit.less}
            disabled={config.maxPerDay <= 1}
            onPress={() => void update({ ...config, maxPerDay: config.maxPerDay - 1 })}
          />
          <Button
            variant="secondary"
            title="+"
            accessibilityLabel={t.limit.more}
            disabled={config.maxPerDay >= MAX_PER_DAY_LIMIT}
            onPress={() => void update({ ...config, maxPerDay: config.maxPerDay + 1 })}
          />
        </View>
        {dropped > 0 && <Text size="small">{t.limit.dropped(dropped)}</Text>}
      </Card>

      {message && (
        <Text accessibilityRole="alert" tone="severe" bold>
          {message}
        </Text>
      )}
    </ScrollView>
  );
}

function TimeField({
  label,
  value,
  onCommit,
}: {
  label: string;
  value: string;
  onCommit: (t: string) => void;
}) {
  const [v, setV] = useState(value);
  return (
    <View style={styles.field}>
      <TextInput
        value={v}
        onChangeText={setV}
        onEndEditing={() => onCommit(v.trim())}
        onSubmitEditing={() => onCommit(v.trim())}
        accessibilityLabel={label}
        keyboardType="numbers-and-punctuation"
        style={styles.input}
        maxFontSizeMultiplier={2}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: space.xxl, gap: space.lg },
  switchRow: { flexDirection: 'row', alignItems: 'center', minHeight: MIN_TOUCH, gap: space.md },
  grow: { flex: 1 },
  field: { gap: space.xs },
  input: {
    minHeight: MIN_TOUCH,
    borderWidth: 2,
    borderColor: colors.controlBorder,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    paddingHorizontal: space.md,
    color: colors.ink,
    fontFamily: fontFamily.regular,
    fontSize: fontSize.body,
  },
});
