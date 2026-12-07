import { useCallback, useEffect, useState } from 'react';
import { ScrollView, Share, StyleSheet, TextInput } from 'react-native';

import { useRepositories, useToday } from '@/lib/repositories';
import {
  Button,
  Card,
  colors,
  fontFamily,
  fontSize,
  MIN_TOUCH,
  radius,
  ScalePills,
  space,
  Text,
  type ScaleValue,
} from '@/ui';

import { feedbackText, loadFeedback, saveFeedback, type FeedbackEntry } from './store';
import { feedbackStrings as t } from './strings';

/** Not in the main navigation: reached from Settings. Feedback stays on the phone until she shares it. */
export function FeedbackScreen({ onClose }: { onClose: () => void }) {
  const repos = useRepositories();
  const today = useToday();
  const [all, setAll] = useState<FeedbackEntry[]>([]);
  const [ease, setEase] = useState<ScaleValue | null>(null);
  const [helped, setHelped] = useState('');
  const [hard, setHard] = useState('');
  const [msg, setMsg] = useState<{ text: string; bad: boolean } | null>(null);

  const reload = useCallback(async () => setAll(await loadFeedback(repos)), [repos]);

  useEffect(() => {
    let cancelled = false;
    loadFeedback(repos)
      .then((list) => {
        if (cancelled) return;
        setAll(list);
        const mine = list.find((e) => e.day === today);
        if (mine) {
          setEase(mine.ease);
          setHelped(mine.helped);
          setHard(mine.hard);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [repos, today]);

  async function save() {
    try {
      await saveFeedback(repos, { day: today, ease, helped, hard });
      await reload();
      setMsg({ text: t.saved, bad: false });
    } catch {
      setMsg({ text: t.error, bad: true });
    }
  }

  async function share() {
    try {
      await Share.share({ message: feedbackText(all), title: t.title });
      setMsg({ text: t.shared, bad: false });
    } catch {
      setMsg({ text: t.error, bad: true });
    }
  }

  const earlier = all.filter((e) => e.day !== today);
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <Text accessibilityRole="header" size="title" bold>
        {t.title}
      </Text>
      <Text tone="muted">{t.intro}</Text>

      <Text accessibilityRole="header" bold>
        {t.q1.heading}
      </Text>
      <ScalePills
        labels={t.q1.labels}
        accessibilityLabel={t.q1.group}
        value={ease}
        onChange={setEase}
      />

      <Text accessibilityRole="header" bold>
        {t.q2.heading}
      </Text>
      <TextInput
        value={helped}
        onChangeText={setHelped}
        accessibilityLabel={t.q2.label}
        multiline
        style={styles.input}
        maxFontSizeMultiplier={2}
      />

      <Text accessibilityRole="header" bold>
        {t.q3.heading}
      </Text>
      <TextInput
        value={hard}
        onChangeText={setHard}
        accessibilityLabel={t.q3.label}
        multiline
        style={styles.input}
        maxFontSizeMultiplier={2}
      />

      <Button title={t.save} onPress={() => void save()} />

      {msg && (
        <Text
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          bold
          tone={msg.bad ? 'severe' : 'teal'}
        >
          {msg.text}
        </Text>
      )}

      <Text accessibilityRole="header" size="large" bold>
        {t.earlier}
      </Text>
      {earlier.length === 0 && <Text tone="muted">{t.none}</Text>}
      {earlier.map((e) => (
        <Card key={e.day}>
          <Text bold>{e.day}</Text>
          {e.ease !== null && <Text>{`${t.q1.labels[e.ease - 1]} (${e.ease} of 5)`}</Text>}
          {e.helped ? <Text>{`Helped: ${e.helped}`}</Text> : null}
          {e.hard ? <Text>{`Got in the way: ${e.hard}`}</Text> : null}
        </Card>
      ))}

      <Card>
        <Text accessibilityRole="header" bold>
          {t.shareHeading}
        </Text>
        <Text>{t.shareBody}</Text>
        <Text size="small" tone="muted" accessibilityLabel={`Preview: ${feedbackText(all)}`}>
          {feedbackText(all)}
        </Text>
        <Button variant="secondary" title={t.share} onPress={() => void share()} />
      </Card>

      <Button title={t.back} variant="quiet" onPress={onClose} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: space.xxl, gap: space.lg },
  input: {
    minHeight: MIN_TOUCH * 2,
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
