import { useCallback, useEffect, useState } from 'react';
import { Linking, Switch, TextInput, View } from 'react-native';

import { painStrings } from '@/features/pain/strings';
import { formatDate } from '@/lib/dates';
import { useAuth } from '@/lib/platform/context';
import { useNow, useRepositories } from '@/lib/repositories';
import {
  Button,
  Card,
  Screen,
  Tag,
  TopAppBar,
  fontFamily,
  fontSize,
  MIN_TOUCH,
  painLabel,
  radius,
  SegmentedControl,
  space,
  Text,
  makeStyles,
  useTheme,
} from '@/ui';

import { getLockEnabled, getQuestions, saveQuestions, setLockEnabled } from './data';
import { useLock } from './LockProvider';
import { RecordForm } from './RecordForm';
import { RecordSection } from './RecordSection';
import { buildSections } from './sections';
import { passportStrings as t } from './strings';

type View_ = 'quick' | 'full';
const DAY_MS = 24 * 60 * 60 * 1000;

type Glance = {
  name: string;
  dob: string | null;
  allergies: string[];
  medication: string[];
  emergency: string | null;
  emergencyName: string | null;
  emergencyPhone: string | null;
  rightNow: string | null;
};

type Props = { onShare: () => void; onClinician: () => void };

export function PassportScreen({ onShare, onClinician }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const repos = useRepositories();
  const now = useNow();
  const auth = useAuth();
  const lock = useLock();
  const [view, setView] = useState<View_>('quick');
  const [glance, setGlance] = useState<Glance | null>(null);
  const [editingAbout, setEditingAbout] = useState(false);
  const [lockOn, setLockOn] = useState(true);
  const [lockMessage, setLockMessage] = useState<string | null>(null);
  const [questions, setQuestions] = useState<string[]>([]);
  const [newQuestion, setNewQuestion] = useState('');
  const [sections] = useState(() => buildSections(repos));

  const load = useCallback(async () => {
    const [profile, allergies, meds, contacts, latest] = await Promise.all([
      repos.profile.get(),
      repos.allergies.list(),
      repos.medications.list(),
      repos.emergencyContacts.list(),
      repos.painEntries.latest(),
    ]);
    const recent = latest && now() - latest.occurredAt < DAY_MS ? latest : null;
    const c = contacts[0];
    setGlance({
      name: profile.fullName,
      dob: profile.dateOfBirth,
      allergies: allergies.map((a) => a.substance),
      medication: meds.filter((m) => m.active).map((m) => m.name),
      emergencyName: c ? c.name : null,
      emergencyPhone: c ? c.phone : null,
      emergency: c ? `${c.name}${c.relationship ? ` (${c.relationship})` : ''}, ${c.phone}` : null,
      rightNow: recent
        ? `${recent.regions.map((r) => painStrings.regions[r.region]).join(', ')}, ${recent.strength} of 10 (${painLabel(recent.strength)})`
        : null,
    });
  }, [repos, now]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [on, qs] = await Promise.all([getLockEnabled(repos), getQuestions(repos)]);
        if (cancelled) return;
        setLockOn(on);
        setQuestions(qs);
        await load();
      } catch {
        // The sections below still load on their own.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [repos, load]);

  async function toggleLock(next: boolean) {
    setLockMessage(null);
    if (!next && lockOn) {
      // Turning the lock off needs the lock first, so a borrowed unlocked phone cannot do it quietly.
      const ok = auth ? await auth.authenticate(t.lockOffReason).catch(() => false) : false;
      if (!ok) {
        setLockMessage(t.lock.notUnlocked);
        return;
      }
    }
    await setLockEnabled(repos, next);
    setLockOn(next);
    await lock.refresh(next);
  }

  async function addQuestion() {
    const q = newQuestion.trim();
    if (!q) return;
    const next = [...questions, q];
    await saveQuestions(repos, next);
    setQuestions(next);
    setNewQuestion('');
  }

  async function removeQuestion(i: number) {
    const next = questions.filter((_, j) => j !== i);
    await saveQuestions(repos, next);
    setQuestions(next);
  }

  return (
    <Screen header={<TopAppBar title={t.title} />}>
      <Text tone="muted">{t.subtitle}</Text>

      <SegmentedControl<View_>
        accessibilityLabel={t.view}
        value={view}
        options={[
          { value: 'quick', label: t.quick },
          { value: 'full', label: t.full },
        ]}
        onChange={setView}
      />

      <Card accessible={false} tone="hero" container="teal">
        <Text accessibilityRole="header" bold>
          {t.thirty}
        </Text>
        {glance && (
          <>
            <Fact label={t.name} value={glance.name || t.notAdded} big />
            <Fact label={t.dob} value={glance.dob ? formatDate(glance.dob) : t.notAdded} />
            <View
              accessible
              accessibilityLabel={`${t.allergies}: ${glance.allergies.join(', ') || t.noneYet}`}
              style={styles.fact}
            >
              <Text size="small" tone="muted">
                {t.allergies}
              </Text>
              {glance.allergies.length === 0 ? (
                <Text bold>{t.noneYet}</Text>
              ) : (
                <View style={styles.tags}>
                  {glance.allergies.map((a) => (
                    <Tag key={a} kind="shortened" label={a} icon="allergies" />
                  ))}
                </View>
              )}
            </View>
            <Fact label={t.medication} value={glance.medication.join(', ') || t.noneYet} />
            <Fact label={t.emergency} value={glance.emergency ?? t.notAdded} />
            {glance.emergencyPhone && (
              <Button
                variant="secondary"
                icon="emergency"
                title={t.callEmergency(glance.emergencyName ?? '')}
                onPress={() =>
                  void Linking.openURL(`tel:${glance.emergencyPhone!.replace(/\s+/g, '')}`)
                }
              />
            )}
            {glance.rightNow && <Fact label={t.rightNow} value={glance.rightNow} />}
          </>
        )}
        {!editingAbout && (
          <Button variant="secondary" title={t.editDetails} onPress={() => setEditingAbout(true)} />
        )}
      </Card>

      {editingAbout && (
        <AboutForm
          onClose={async () => {
            setEditingAbout(false);
            await load();
          }}
        />
      )}

      <Button title={t.clinician} icon="passport" onPress={onClinician} />
      <Button variant="tonal" title={t.share} icon="share" onPress={onShare} />

      {view === 'full' && (
        <>
          {sections.map((s) => (
            <RecordSection key={s.id} section={s} onChanged={() => void load()} />
          ))}

          <View style={styles.block}>
            <Text accessibilityRole="header" size="large" bold>
              {t.questions.heading}
            </Text>
            <Text size="small" tone="muted">
              {t.questions.hint}
            </Text>
            {questions.length === 0 && <Text tone="muted">{t.questions.empty}</Text>}
            {questions.map((q, i) => (
              <Card key={`${i}-${q}`}>
                <Text>{q}</Text>
                <Button
                  variant="quiet"
                  title="Remove"
                  accessibilityLabel={t.questions.remove(q)}
                  onPress={() => void removeQuestion(i)}
                />
              </Card>
            ))}
            <TextInput
              value={newQuestion}
              onChangeText={setNewQuestion}
              accessibilityLabel={t.questions.label}
              placeholder={t.questions.label}
              placeholderTextColor={colors.muted}
              style={styles.input}
              maxFontSizeMultiplier={2}
            />
            <Button
              variant="secondary"
              title={t.questions.add}
              onPress={() => void addQuestion()}
            />
          </View>
        </>
      )}

      <View style={styles.block}>
        {auth ? (
          <View style={styles.switchRow}>
            <Text style={styles.grow}>{t.lockSetting}</Text>
            <Switch
              accessibilityRole="switch"
              accessibilityLabel={t.lockSetting}
              value={lockOn}
              onValueChange={(v) => void toggleLock(v)}
              trackColor={{ false: colors.controlBorder, true: colors.teal }}
              thumbColor={colors.surface}
            />
          </View>
        ) : (
          <Text tone="muted">{t.lockNoPhone}</Text>
        )}
        {lock.unavailable && <Text tone="muted">{t.lockUnavailable}</Text>}
        {lockMessage && (
          <Text accessibilityRole="alert" bold tone="teal">
            {lockMessage}
          </Text>
        )}
      </View>
    </Screen>
  );
}

function Fact({ label, value, big }: { label: string; value: string; big?: boolean }) {
  const styles = useStyles();
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`} style={styles.fact}>
      <Text size="small" tone="muted">
        {label}
      </Text>
      <Text bold size={big ? 'title' : undefined}>
        {value}
      </Text>
    </View>
  );
}

function AboutForm({ onClose }: { onClose: () => Promise<void> }) {
  const { profile } = useRepositories();
  const [initial, setInitial] = useState<Record<string, string> | null>(null);
  useEffect(() => {
    profile
      .get()
      .then((p) =>
        setInitial({
          fullName: p.fullName,
          dateOfBirth: p.dateOfBirth ?? '',
          countryCode: p.countryCode ?? '',
        }),
      )
      .catch(() => setInitial({ fullName: '', dateOfBirth: '', countryCode: '' }));
  }, [profile]);
  if (!initial) return null;
  return (
    <RecordForm
      title={t.about.heading}
      initial={initial}
      fields={[
        { key: 'fullName', label: t.about.fullName, kind: 'text' },
        { key: 'dateOfBirth', label: t.about.dob, kind: 'text', hint: t.about.dobHint },
        { key: 'countryCode', label: t.about.country, kind: 'text', hint: t.about.countryHint },
      ]}
      onCancel={() => void onClose()}
      onSave={async (v) => {
        await profile.save({
          fullName: (v.fullName ?? '').trim(),
          dateOfBirth: (v.dateOfBirth ?? '').trim() || null,
          countryCode: (v.countryCode ?? '').trim().toUpperCase() || null,
        });
        await onClose();
      }}
    />
  );
}

const useStyles = makeStyles((c) => ({
  screen: { flex: 1, backgroundColor: c.background },
  content: { padding: space.xxl, gap: space.lg },
  block: { gap: space.md },
  fact: { gap: 2 },
  tags: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  switchRow: { flexDirection: 'row', alignItems: 'center', minHeight: MIN_TOUCH, gap: space.md },
  grow: { flex: 1 },
  input: {
    minHeight: MIN_TOUCH,
    borderWidth: 2,
    borderColor: c.controlBorder,
    borderRadius: radius.sm,
    backgroundColor: c.surface,
    paddingHorizontal: space.md,
    color: c.ink,
    fontFamily: fontFamily.regular,
    fontSize: fontSize.body,
  },
}));
