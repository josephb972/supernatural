import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';

import {
  OFFERED_REGIONS,
  DURATION_KINDS,
  PAIN_TRIGGERS,
  PAIN_TYPES,
  type BodyRegion,
  type PainEntry,
} from '@/db/models';
import { CrisisNotice } from '@/features/safety/CrisisNotice';
import { mentionsSelfHarm } from '@/lib/crisis';
import { useNow, useRepositories } from '@/lib/repositories';
import {
  Button,
  Chip,
  colors,
  fontFamily,
  fontSize,
  MIN_TOUCH,
  PainStrength,
  radius,
  ScalePills,
  SegmentedControl,
  space,
  Text,
  type ScaleValue,
} from '@/ui';

import { BodyMap } from './BodyMap';
import type { BodyView } from './bodyMapLayout';
import {
  describeEntry,
  emptyForm,
  formatClock,
  fromEntry,
  missingMessage,
  regionLabel,
  toggleIn,
  fromEntryForEdit,
  toInput,
  whenOptions,
  withRegionStrength,
  type PainFormState,
} from './form';
import { RegionStrengthRows } from './RegionStrengthRows';
import { historyStrings as hs } from './historyStrings';
import { painStrings as t } from './strings';

type Props = {
  /** Called when the sheet should close. */
  onClose: () => void;
  /** Flare mode: only where it hurts and how strong. Everything else is skipped. */
  simple?: boolean;
  /** Edit this existing entry instead of making a new one. */
  editId?: string;
  /** After a new entry is saved: opens it in the diary. */
  onOpenEntry?: (id: string) => void;
};

export function PainLogScreen({ onClose, simple = false, editId, onOpenEntry }: Props) {
  const { painEntries } = useRepositories();
  const now = useNow();
  const [form, setForm] = useState<PainFormState>(() => emptyForm(now()));
  const [last, setLast] = useState<PainEntry | null>(null);
  const [view, setView] = useState<BodyView>('front');
  const [showList, setShowList] = useState(false);
  // Regions from older entries are no longer offered, but if one is selected (for example via
  // "Same as last time") it stays visible and can be switched off.
  const earlier = form.regions.filter((r) => !OFFERED_REGIONS.includes(r));
  const regionGroups = earlier.length
    ? [...t.regionGroups, { title: t.earlierRegions, regions: earlier }]
    : t.regionGroups;
  const [changingTime, setChangingTime] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedWithCrisis, setSavedWithCrisis] = useState(false);
  const [savedId, setSavedId] = useState<string | null>(null);
  const [missing, setMissing] = useState(false);
  const noteRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
    if (!editId) return;
    let cancelled = false;
    painEntries
      .get(editId)
      .then((e) => {
        if (cancelled) return;
        if (e) setForm(fromEntryForEdit(e));
        else setMissing(true);
      })
      .catch(() => {
        if (!cancelled) setMissing(true);
      });
    return () => {
      cancelled = true;
    };
  }, [editId, painEntries]);

  useEffect(() => {
    if (editId) return;
    let cancelled = false;
    painEntries
      .latest()
      .then((e) => {
        if (!cancelled) setLast(e);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [editId, painEntries]);

  const patch = (p: Partial<PainFormState>) => {
    setForm((f) => ({ ...f, ...p }));
    setMessage(null);
  };
  const toggleRegion = (r: BodyRegion, on: boolean) =>
    setForm((f) => {
      const next = { ...f, regions: toggleIn(f.regions, r, on) };
      return on ? next : withRegionStrength(next, r, null);
    });

  async function save() {
    const missing = missingMessage(form);
    if (missing) {
      setMessage(missing);
      return;
    }
    if (saving) return;
    setSaving(true);
    try {
      let id = editId;
      if (editId) await painEntries.update(editId, toInput(form));
      else id = (await painEntries.create(toInput(form))).id;
      const crisis = mentionsSelfHarm(form.note);
      if (crisis) setSavedWithCrisis(true);
      // A new entry (not flare mode) shows a short confirmation with a way to see it.
      if (!editId && !simple && id && onOpenEntry) setSavedId(id);
      else if (!crisis) onClose();
    } catch {
      setMessage(t.saveError);
    } finally {
      setSaving(false);
    }
  }

  if (savedWithCrisis || savedId) {
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        <Text accessibilityRole="header" size="title" bold>
          {t.saved}
        </Text>
        {savedWithCrisis && <CrisisNotice />}
        {savedId && onOpenEntry && (
          <Button
            title={hs.seeInDiary}
            variant="secondary"
            onPress={() => {
              onClose();
              onOpenEntry(savedId);
            }}
          />
        )}
        <Button title={t.done} onPress={onClose} />
      </ScrollView>
    );
  }

  if (missing) {
    return (
      <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
        <Text accessibilityRole="header" size="title" bold>
          {t.gone}
        </Text>
        <Button title={t.close} variant="secondary" onPress={onClose} />
      </ScrollView>
    );
  }

  const whenLabel = formatClock(form.occurredAt);
  const noteCrisis = mentionsSelfHarm(form.note);

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <Text accessibilityRole="header" size="title" bold>
        {editId ? t.editTitle : t.title}
      </Text>

      {last && !editId && (
        <Button
          variant="secondary"
          title={t.sameAsLast}
          accessibilityLabel={`${t.sameAsLast}: ${describeEntry(last)}`}
          accessibilityHint={t.sameAsLastHint}
          onPress={() => {
            setForm(fromEntry(last, now()));
            setMessage(null);
          }}
        />
      )}

      {/* When */}
      {!simple && (
        <Section title={t.when.heading}>
          <View style={styles.rowBetween}>
            <Text size="large" bold>
              {form.occurredAt === now() ? `${t.when.now}, ${whenLabel}` : whenLabel}
            </Text>
            <Button
              variant="quiet"
              title={changingTime ? t.when.done : t.when.change}
              accessibilityLabel={changingTime ? t.when.done : `${t.when.change} time`}
              onPress={() => setChangingTime((v) => !v)}
            />
          </View>
          {changingTime && (
            <View style={styles.wrap}>
              {whenOptions(now()).map((o) => (
                <Chip
                  key={o.key}
                  label={o.label}
                  selected={form.occurredAt === o.at}
                  onToggle={() => patch({ occurredAt: o.at })}
                />
              ))}
            </View>
          )}
        </Section>
      )}

      {/* Where */}
      <Section title={t.where.heading} hint={t.where.hint}>
        <SegmentedControl
          accessibilityLabel={t.where.view}
          value={view}
          onChange={setView}
          options={[
            { value: 'front', label: t.where.front },
            { value: 'back', label: t.where.back },
          ]}
        />
        <BodyMap
          view={view}
          selected={form.regions}
          strength={form.strength}
          onToggle={toggleRegion}
        />
        <Text size="small" tone="muted">
          {t.where.leftNote}
        </Text>
        <Text accessibilityLiveRegion="polite">
          {t.where.selected(form.regions.map(regionLabel))}
        </Text>
        <Button
          variant="quiet"
          title={showList ? t.where.hideList : t.where.list}
          onPress={() => setShowList((v) => !v)}
        />
        {showList && (
          <View style={styles.groups}>
            {regionGroups.map((g) => (
              <View key={g.title} style={styles.group}>
                <Text bold accessibilityRole="header">
                  {g.title}
                </Text>
                <View style={styles.wrap}>
                  {g.regions.map((r) => (
                    <Chip
                      key={r}
                      label={regionLabel(r)}
                      selected={form.regions.includes(r)}
                      onToggle={(on) => toggleRegion(r, on)}
                    />
                  ))}
                </View>
              </View>
            ))}
          </View>
        )}
        {!simple && (
          <RegionStrengthRows
            regions={form.regions}
            overall={form.strength}
            values={form.regionStrength}
            onChange={(r, v) => setForm((f) => withRegionStrength(f, r, v))}
          />
        )}
      </Section>

      {/* Feel */}
      {!simple && (
        <Section title={t.feel.heading}>
          <View style={styles.wrap}>
            {PAIN_TYPES.map((k) => (
              <Chip
                key={k}
                label={t.types[k]}
                selected={form.types.includes(k)}
                onToggle={(on) => patch({ types: toggleIn(form.types, k, on) })}
              />
            ))}
          </View>
        </Section>
      )}

      {/* Strength */}
      <Section title={t.strength.heading}>
        <View style={styles.wrap}>
          {t.strength.quick.map((q) => (
            <Button
              key={q.label}
              variant="secondary"
              title={q.label}
              accessibilityLabel={t.strength.quickLabel(q.label, q.value)}
              onPress={() => patch({ strength: q.value })}
            />
          ))}
        </View>
        <PainStrength value={form.strength ?? 0} onChange={(v) => patch({ strength: v })} />
        {form.strength === null && (
          <Text size="small" tone="muted">
            {t.strength.unset}
          </Text>
        )}
      </Section>

      {/* Duration */}
      {!simple && (
        <Section title={t.duration.heading}>
          <View style={styles.wrap}>
            {DURATION_KINDS.map((k) => (
              <Chip
                key={k}
                label={t.durations[k]}
                selected={form.durationKind === k}
                onToggle={(on) => patch({ durationKind: on ? k : null })}
              />
            ))}
          </View>
          <View style={styles.switchRow}>
            <Text style={styles.grow}>{t.duration.ongoing}</Text>
            <Switch
              accessibilityRole="switch"
              accessibilityLabel={t.duration.ongoing}
              value={form.ongoing}
              onValueChange={(v) => patch({ ongoing: v })}
              trackColor={{ false: colors.controlBorder, true: colors.teal }}
              thumbColor={colors.surface}
            />
          </View>
        </Section>
      )}

      {/* Triggers */}
      {!simple && (
        <Section title={t.triggers.heading}>
          <View style={styles.wrap}>
            {PAIN_TRIGGERS.map((k) => (
              <Chip
                key={k}
                label={t.triggerLabels[k]}
                selected={form.triggers.includes(k)}
                onToggle={(on) => patch({ triggers: toggleIn(form.triggers, k, on) })}
              />
            ))}
          </View>
        </Section>
      )}

      {/* Mind */}
      {!simple && (
        <Section title={t.mind.heading}>
          <ScalePills
            tone="mind"
            labels={t.mind.labels}
            accessibilityLabel="Mind"
            value={form.mindState}
            onChange={(v: ScaleValue) => patch({ mindState: v })}
          />
        </Section>
      )}

      {/* Note */}
      {!simple && (
        <Section title={t.note.heading}>
          <TextInput
            ref={noteRef}
            multiline
            value={form.note}
            onChangeText={(v) => patch({ note: v })}
            placeholder={t.note.placeholder}
            placeholderTextColor={colors.muted}
            accessibilityLabel={t.note.label}
            accessibilityHint={t.note.dictateTip}
            style={styles.input}
            maxFontSizeMultiplier={2}
          />
          <Button
            variant="secondary"
            title={t.note.speak}
            accessibilityHint={t.note.speakHint}
            onPress={() => noteRef.current?.focus()}
          />
          <Text size="small" tone="muted">
            {t.note.dictateTip}
          </Text>
          {noteCrisis && <CrisisNotice />}
        </Section>
      )}

      {message && (
        <Text accessibilityRole="alert" tone="severe" bold>
          {message}
        </Text>
      )}
      <Button title={editId ? t.saveEdit : t.save} disabled={saving} onPress={() => void save()} />
      <Text size="small" tone="muted" style={styles.center}>
        {t.saveNote}
      </Text>
      <Button title={t.close} variant="quiet" onPress={onClose} />
    </ScrollView>
  );
}

function Section({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" size="large" bold>
        {title}
      </Text>
      {hint && (
        <Text size="small" tone="muted">
          {hint}
        </Text>
      )}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: space.xxl, gap: space.xl },
  section: { gap: space.md },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  groups: { gap: space.lg },
  group: { gap: space.sm },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  switchRow: { flexDirection: 'row', alignItems: 'center', minHeight: MIN_TOUCH, gap: space.md },
  grow: { flex: 1 },
  center: { textAlign: 'center' },
  input: {
    minHeight: 96,
    borderWidth: 2,
    borderColor: colors.controlBorder,
    borderRadius: radius.sm,
    backgroundColor: colors.surface,
    padding: space.md,
    color: colors.ink,
    fontFamily: fontFamily.regular,
    fontSize: fontSize.body,
    textAlignVertical: 'top',
  },
});
