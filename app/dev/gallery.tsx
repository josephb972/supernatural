import { Redirect } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import {
  Button,
  Card,
  Chip,
  colors,
  PainStrength,
  ScalePills,
  type ScaleValue,
  SegmentedControl,
  space,
  Tag,
  type TagKind,
  TabBar,
  Text,
} from '@/ui';

const TAGS: TagKind[] = ['essential', 'kept', 'shortened', 'moved', 'optional', 'bonus'];
const MODES = [
  { value: 'rest', label: 'Rest' },
  { value: 'gentle', label: 'Gentle' },
  { value: 'steady', label: 'Steady' },
  { value: 'full', label: 'Full' },
] as const;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text size="large" bold accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

/** Hidden developer screen (/dev/gallery). Not linked from the UI; dev builds only. */
export default function Gallery() {
  const [chips, setChips] = useState({ burning: true, aching: false });
  const [energy, setEnergy] = useState<ScaleValue | null>(3);
  const [mind, setMind] = useState<ScaleValue | null>(null);
  const [mode, setMode] = useState<(typeof MODES)[number]['value']>('gentle');
  const [pain, setPain] = useState(5);
  const [tab, setTab] = useState(0);

  if (!__DEV__) return <Redirect href="/" />;

  const noop = () => {};
  const tabs = ['Today', 'Plan', 'Patterns', 'Passport'] as const;
  const icons = ['sun', 'calendar', 'chart', 'passport'] as const;

  return (
    <ScrollView style={styles.page} contentContainerStyle={styles.content}>
      <Text size="display" bold accessibilityRole="header">
        Component gallery
      </Text>
      <Section title="Button">
        <Button title="Build my day" onPress={noop} />
        <Button title="Save" variant="secondary" onPress={noop} />
        <Button title="In a flare? Skip questions, just plan rest" variant="quiet" onPress={noop} />
        <Button title="Disabled" variant="secondary" disabled onPress={noop} />
      </Section>
      <Section title="Chip">
        <View style={styles.wrap}>
          <Chip
            label="Burning"
            selected={chips.burning}
            onToggle={(v) => setChips((c) => ({ ...c, burning: v }))}
          />
          <Chip
            label="Aching"
            selected={chips.aching}
            onToggle={(v) => setChips((c) => ({ ...c, aching: v }))}
          />
        </View>
      </Section>
      <Section title="SegmentedControl">
        <SegmentedControl
          options={MODES}
          value={mode}
          onChange={setMode}
          accessibilityLabel="Day mode"
        />
      </Section>
      <Section title="Card">
        <Card>
          <Text bold>Plain card</Text>
          <Text tone="muted">Used for check-in rows and plan items.</Text>
        </Card>
        <Card tone="accent">
          <Text bold tone="onTeal">
            Accent card
          </Text>
          <Text tone="onTeal">Today looks like Gentle.</Text>
        </Card>
      </Section>
      <Section title="ScalePills">
        <ScalePills
          labels={['Empty', 'Low', 'Okay', 'Good', 'Full']}
          value={energy}
          onChange={setEnergy}
          accessibilityLabel="Energy"
        />
        <ScalePills
          tone="mind"
          labels={['Heavy', 'Low', 'Okay', 'Steady', 'Bright']}
          value={mind}
          onChange={setMind}
          accessibilityLabel="Mind"
        />
      </Section>
      <Section title="PainStrength">
        <PainStrength value={pain} onChange={setPain} />
      </Section>
      <Section title="Tag">
        <View style={styles.wrap}>
          {TAGS.map((k) => (
            <Tag key={k} kind={k} />
          ))}
        </View>
      </Section>
      <Section title="TabBar">
        <View style={styles.tabWrap}>
          <TabBar
            items={
              tabs.map((label, i) => ({
                key: label,
                label,
                icon: icons[i],
                active: tab === i,
                onPress: () => setTab(i),
              })) as never
            }
            onLog={noop}
          />
        </View>
      </Section>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.background },
  content: { padding: space.xl, gap: space.xxl, paddingBottom: 64 },
  section: { gap: space.md },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tabWrap: { overflow: 'hidden', borderRadius: 12, paddingTop: 20 },
});
