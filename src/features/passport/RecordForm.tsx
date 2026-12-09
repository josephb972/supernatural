import { useState } from 'react';
import { Switch, TextInput, View } from 'react-native';

import {
  Button,
  Card,
  Chip,
  fontFamily,
  fontSize,
  MIN_TOUCH,
  radius,
  space,
  Text,
  makeStyles,
  useTheme,
} from '@/ui';

import type { Field, Values } from './sections';
import { passportStrings as t } from './strings';

type Props = {
  title: string;
  fields: readonly Field[];
  initial: Values;
  /** Throws a ValidationError (plain English message) when something is not right. */
  onSave: (values: Values) => Promise<void>;
  onCancel: () => void;
  /** Present when editing an existing record. */
  onDelete?: () => Promise<void>;
  deleteName?: string;
};

/** One generic form for every passport record. Required fields are the only things needed. */
export function RecordForm({
  title,
  fields,
  initial,
  onSave,
  onCancel,
  onDelete,
  deleteName,
}: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [values, setValues] = useState<Values>(initial);
  const [message, setMessage] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);

  const set = (k: string, v: string) => {
    setValues((x) => ({ ...x, [k]: v }));
    setMessage(null);
  };

  async function save() {
    if (fields.some((f) => f.required && !(values[f.key] ?? '').trim())) {
      setMessage(t.form.needName);
      return;
    }
    try {
      await onSave(values);
    } catch (e) {
      setMessage(e instanceof Error && e.name === 'ValidationError' ? e.message : t.form.error);
    }
  }

  return (
    <Card>
      <Text accessibilityRole="header" bold>
        {title}
      </Text>
      {fields.map((f) => (
        <View key={f.key} style={styles.field}>
          {f.kind === 'text' && (
            <>
              <Text size="small" bold>
                {f.label}
              </Text>
              <TextInput
                value={values[f.key] ?? ''}
                onChangeText={(v) => set(f.key, v)}
                accessibilityLabel={f.label}
                accessibilityHint={f.hint}
                keyboardType={f.keyboard ?? 'default'}
                placeholder={f.hint}
                placeholderTextColor={colors.muted}
                style={styles.input}
                maxFontSizeMultiplier={2}
              />
            </>
          )}
          {f.kind === 'choice' && (
            <>
              <Text size="small" bold>
                {f.label}
              </Text>
              <View style={styles.wrap} accessibilityRole="radiogroup" accessibilityLabel={f.label}>
                {f.options!.map((o) => (
                  <Chip
                    key={o.value}
                    label={o.label}
                    selected={values[f.key] === o.value}
                    onToggle={() => set(f.key, o.value)}
                  />
                ))}
              </View>
            </>
          )}
          {f.kind === 'switch' && (
            <View style={styles.switchRow}>
              <Text style={styles.grow}>{f.label}</Text>
              <Switch
                accessibilityRole="switch"
                accessibilityLabel={f.label}
                value={values[f.key] !== 'false'}
                onValueChange={(v) => set(f.key, String(v))}
                trackColor={{ false: colors.controlBorder, true: colors.teal }}
                thumbColor={colors.surface}
              />
            </View>
          )}
        </View>
      ))}
      {message && (
        <Text accessibilityRole="alert" tone="severe" bold>
          {message}
        </Text>
      )}
      <Button title={t.form.save} onPress={() => void save()} />
      <Button title={t.form.cancel} variant="quiet" onPress={onCancel} />
      {onDelete && !confirming && (
        <Button
          title={t.form.delete}
          variant="secondary"
          accessibilityLabel={`${t.form.delete} ${deleteName ?? ''}`.trim()}
          onPress={() => setConfirming(true)}
        />
      )}
      {onDelete && confirming && (
        <View style={styles.field}>
          <Text bold accessibilityRole="alert">
            {t.form.confirm(deleteName ?? 'this')}
          </Text>
          <Button title={t.form.confirmYes} variant="secondary" onPress={() => void onDelete()} />
          <Button title={t.form.keep} variant="quiet" onPress={() => setConfirming(false)} />
        </View>
      )}
    </Card>
  );
}

const useStyles = makeStyles((c) => ({
  field: { gap: space.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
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
