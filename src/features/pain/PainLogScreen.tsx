import { useEffect, useRef, useState } from 'react';
import { Pressable, Switch, TextInput, View } from 'react-native';

import {
  BODY_REGIONS,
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
  fontFamily,
  fontSize,
  hapticSaved,
  Icon,
  layout,
  makeStyles,
  MIN_TOUCH,
  PainStrength,
  radius,
  ScalePills,
  Screen,
  SegmentedControl,
  space,
  Text,
  TopAppBar,
  useTheme,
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
  toInput,
  whenOptions,
  type PainFormState,
} from './form';
import { painStrings as t } from './strings';

type Props = {
  /** Called when the sheet should close. */
  onClose: () => void;
  /** Flare mode: only where it hurts and how strong. Everything else is skipped. */
  simple?: boolean;
  /** Start with "Add details" open (the Mood quick-log opens it so the mind row is in view). */
  detailsOpen?: boolean;
};

export function PainLogScreen({ onClose, simple = false, detailsOpen = false }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [open, setOpen] = useState(detailsOpen);
  const { painEntries } = useRepositories();
  const now = useNow();
  const [form, setForm] = useState<PainFormState>(() => emptyForm(now()));
  const [last, setLast] = useState<PainEntry | null>(null);
  const [view, setView] = useState<BodyView>('front');
  const [showList, setShowList] = useState(false);
  const [changingTime, setChangingTime] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedWithCrisis, setSavedWithCrisis] = useState(false);
  const noteRef = useRef<React.ComponentRef<typeof TextInput>>(null);

  useEffect(() => {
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
  }, [painEntries]);

  const patch = (p: Partial<PainFormState>) => {
    setForm((f) => ({ ...f, ...p }));
    setMessage(null);
  };
  const toggleRegion = (r: BodyRegion, on: boolean) =>
    setForm((f) => ({ ...f, regions: toggleIn(f.regions, r, on) }));

  async function save() {
    const missing = missingMessage(form);
    if (missing) {
      setMessage(missing);
      return;
    }
    if (saving) return;
    setSaving(true);
    try {
      await painEntries.create(toInput(form));
      hapticSaved();
      if (mentionsSelfHarm(form.note)) setSavedWithCrisis(true);
      else onClose();
    } catch {
      setMessage(t.saveError);
    } finally {
      setSaving(false);
    }
  }

  if (savedWithCrisis) {
    return (
      <Screen header={<TopAppBar title={t.saved} />}>
        <CrisisNotice />
        <Button title={t.done} variant="secondary" onPress={onClose} />
      </Screen>
    );
  }

  const whenLabel = formatClock(form.occurredAt);
  const noteCrisis = mentionsSelfHarm(form.note);

  const footer = (
    <View style={styles.bar}>
      {message && (
        <Text accessibilityRole="alert" tone="severe" bold>
          {message}
        </Text>
      )}
      <Button title={t.save} disabled={saving} onPress={() => void save()} />
      <Button title={t.close} variant="quiet" onPress={onClose} />
    </View>
  );

  return (
    <Screen header={<TopAppBar title={t.title} />} footer={footer}>
      {last && (
        <Button
          variant="tonal"
          icon="clock"
          title={t.sameAsLast}
          accessibilityLabel={`${t.sameAsLast}: ${describeEntry(last)}`}
          accessibilityHint={t.sameAsLastHint}
          onPress={() => {
            setForm(fromEntry(last, now()));
            setMessage(null);
          }}
        />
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
          <View style={styles.wrap}>
            {BODY_REGIONS.map((r) => (
              <Chip
                key={r}
                label={regionLabel(r)}
                selected={form.regions.includes(r)}
                onToggle={(on) => toggleRegion(r, on)}
              />
            ))}
          </View>
        )}
      </Section>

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

      {!simple && (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={open ? t.details.hide : t.details.show}
            accessibilityHint={t.details.hint}
            accessibilityState={{ expanded: open }}
            onPress={() => setOpen((v) => !v)}
            style={styles.accordion}
          >
            <Text bold style={styles.grow}>
              {open ? t.details.hide : t.details.show}
            </Text>
            <Icon name={open ? 'chevronUp' : 'chevronDown'} size={24} color={colors.tealText} />
          </Pressable>

          {open && (
            <>
              {/* When */}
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

              {/* Feel */}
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

              {/* Duration */}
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

              {/* Triggers */}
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

              {/* Mind */}
              <Section title={t.mind.heading}>
                <ScalePills
                  tone="mind"
                  labels={t.mind.labels}
                  accessibilityLabel="Mind"
                  value={form.mindState}
                  onChange={(v: ScaleValue) => patch({ mindState: v })}
                />
              </Section>

              {/* Note */}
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
            </>
          )}
        </>
      )}
      <Text size="small" tone="muted" style={styles.center}>
        {t.saveNote}
      </Text>
    </Screen>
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
  const styles = useStyles();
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

const useStyles = makeStyles((c) => ({
  section: { gap: space.md },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  rowBetween: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  switchRow: { flexDirection: 'row', alignItems: 'center', minHeight: MIN_TOUCH, gap: space.md },
  grow: { flex: 1 },
  center: { textAlign: 'center' },
  bar: { padding: layout.screen, gap: space.sm, backgroundColor: c.background },
  accordion: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: MIN_TOUCH,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    backgroundColor: c.tealContainer,
  },
  input: {
    minHeight: 96,
    borderWidth: 2,
    borderColor: c.controlBorder,
    borderRadius: radius.sm,
    backgroundColor: c.surface,
    padding: space.md,
    color: c.ink,
    fontFamily: fontFamily.regular,
    fontSize: fontSize.body,
    textAlignVertical: 'top',
  },
}));
