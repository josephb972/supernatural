import { useState } from 'react';
import { StyleSheet, Switch, TextInput, View } from 'react-native';

import { PLAN_DEMANDS, type DayString, type PlanDemand } from '@/db/models';
import { useRepositories } from '@/lib/repositories';
import {
  BottomSheet,
  Button,
  Dropdown,
  fontFamily,
  fontSize,
  makeStyles,
  MIN_TOUCH,
  radius,
  SegmentedControl,
  space,
  Text,
  useTheme,
} from '@/ui';

import { addItemStrings as t } from './strings';

const DEMAND_OPTIONS = PLAN_DEMANDS.map((d) => ({
  value: d,
  label: t.demandOptions[d].label,
  hint: t.demandOptions[d].hint,
}));

const EFFORT = [
  { value: '1', label: t.effort.light },
  { value: '2', label: t.effort.medium },
  { value: '3', label: t.effort.heavy },
  { value: '4', label: t.effort.veryHeavy },
] as const;

const useStyles = makeStyles((c) => ({
  input: {
    minHeight: MIN_TOUCH,
    borderWidth: 2,
    borderColor: c.controlBorder,
    borderRadius: radius.sm,
    backgroundColor: c.surface,
    paddingHorizontal: space.md,
    fontFamily: fontFamily.regular,
    fontSize: fontSize.body,
    color: c.ink,
  },
}));

const local = StyleSheet.create({
  switchRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: MIN_TOUCH },
  grow: { flex: 1 },
});

/** Manual items, so the app is fully usable without a calendar. Opens as a bottom sheet. */
export function AddItemForm({ day, onAdded }: { day: DayString; onAdded: () => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
  const { planItems } = useRepositories();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [effort, setEffort] = useState<'1' | '2' | '3' | '4'>('2');
  const [demand, setDemand] = useState<PlanDemand>('attention');
  const [essential, setEssential] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function add() {
    const name = title.trim();
    if (!name) {
      setMessage(t.needTitle);
      return;
    }
    try {
      await planItems.create({
        title: name,
        kind: 'task',
        day,
        demand,
        costPoints: demand === 'rest' ? 0 : Number(effort),
        essential,
      });
      setTitle('');
      setEssential(false);
      setEffort('2');
      setDemand('attention');
      setMessage(null);
      setOpen(false);
      onAdded();
    } catch {
      setMessage(t.error);
    }
  }

  return (
    <>
      <Button variant="secondary" title={t.open} icon="plus" onPress={() => setOpen(true)} />
      <BottomSheet
        visible={open}
        onClose={() => setOpen(false)}
        title={t.heading}
        footer={
          <>
            <Button title={t.add} onPress={() => void add()} />
            <Button title={t.cancel} variant="quiet" onPress={() => setOpen(false)} />
          </>
        }
      >
        <TextInput
          value={title}
          onChangeText={(v) => {
            setTitle(v);
            setMessage(null);
          }}
          accessibilityLabel={t.titleLabel}
          placeholder={t.titlePlaceholder}
          placeholderTextColor={colors.muted}
          style={styles.input}
          maxFontSizeMultiplier={2}
        />
        <Dropdown
          label={t.demandLabel}
          options={DEMAND_OPTIONS}
          value={demand}
          onChange={setDemand}
        />
        {demand !== 'rest' && (
          <>
            <Text size="small" tone="muted">
              {t.effortHint}
            </Text>
            <SegmentedControl
              accessibilityLabel={t.effortLabel}
              value={effort}
              options={EFFORT}
              onChange={setEffort}
            />
          </>
        )}
        <View style={local.switchRow}>
          <Text style={local.grow}>{t.essential}</Text>
          <Switch
            accessibilityRole="switch"
            accessibilityLabel={t.essential}
            value={essential}
            onValueChange={setEssential}
            trackColor={{ false: colors.controlBorder, true: colors.teal }}
            thumbColor={colors.surface}
          />
        </View>
        {message && (
          <Text accessibilityRole="alert" tone="severe" bold>
            {message}
          </Text>
        )}
      </BottomSheet>
    </>
  );
}
