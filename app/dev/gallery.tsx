import { Redirect } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import {
  BottomSheet,
  Button,
  Card,
  Chip,
  EmptyState,
  Fab,
  ICON_NAMES,
  Icon,
  layout,
  ListItem,
  makeStyles,
  NavigationBar,
  PainStrength,
  ProgressRing,
  ScalePills,
  type ScaleValue,
  SectionHeader,
  SegmentedControl,
  SkeletonList,
  Snackbar,
  space,
  StatTile,
  TabBar,
  Tag,
  type TagKind,
  Text,
  ThemeProvider,
  TopAppBar,
  type ThemeMode,
} from '@/ui';

const TAGS: TagKind[] = ['essential', 'kept', 'shortened', 'moved', 'optional', 'bonus'];
const MODES = [
  { value: 'rest', label: 'Rest' },
  { value: 'gentle', label: 'Gentle' },
  { value: 'steady', label: 'Steady' },
  { value: 'full', label: 'Full' },
] as const;
const THEMES = [
  { value: 'light', label: 'Light' },
  { value: 'evening', label: 'Evening' },
] as const;

const useStyles = makeStyles((c) => ({
  page: { flex: 1, backgroundColor: c.background },
  content: { padding: layout.screen, gap: layout.section, paddingBottom: 96 },
  section: { gap: space.md },
}));

const local = StyleSheet.create({
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tabWrap: { overflow: 'hidden', borderRadius: 12, paddingTop: 20 },
  stage: { minHeight: 120 },
  flush: { padding: 0 },
  grid: { flexDirection: 'row', gap: space.md },
});

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.section}>
      <Text size="large" bold accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

const noop = () => {};

function GalleryBody({
  theme,
  setTheme,
}: {
  theme: 'light' | 'evening';
  setTheme: (t: 'light' | 'evening') => void;
}) {
  const styles = useStyles();
  const [chips, setChips] = useState({ burning: true, aching: false });
  const [energy, setEnergy] = useState<ScaleValue | null>(3);
  const [mind, setMind] = useState<ScaleValue | null>(null);
  const [mode, setMode] = useState<(typeof MODES)[number]['value']>('gentle');
  const [pain, setPain] = useState(5);
  const [tab, setTab] = useState(0);
  const [sheet, setSheet] = useState(false);

  const tabs = ['Today', 'Plan', 'Patterns', 'Passport'] as const;
  const icons = ['sun', 'calendar', 'chart', 'passport'] as const;

  return (
    <View style={styles.page}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text variant="display" accessibilityRole="header">
          Component gallery
        </Text>
        <SegmentedControl
          options={THEMES}
          value={theme}
          onChange={setTheme}
          accessibilityLabel="Theme"
        />

        <Section title="Type scale">
          <Text variant="display">Display 40</Text>
          <Text variant="headline">Headline 28</Text>
          <Text variant="title">Title 22</Text>
          <Text variant="body">Body 16</Text>
          <Text variant="label">Label 14</Text>
          <Text variant="caption" tone="muted">
            Caption 13
          </Text>
        </Section>
        <Section title="Button">
          <Button title="Build my day" onPress={noop} />
          <Button title="Tonal action" variant="tonal" icon="share" onPress={noop} />
          <Button title="Outlined" variant="secondary" onPress={noop} />
          <Button title="Text button" variant="quiet" onPress={noop} />
          <Button title="Disabled" variant="secondary" disabled onPress={noop} />
        </Section>
        <Section title="Chip">
          <View style={local.wrap}>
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
            <Text bold>Tonal card (default)</Text>
            <Text tone="muted">A white layer, no border.</Text>
          </Card>
          <Card tone="outlined">
            <Text bold>Outlined card</Text>
          </Card>
          <Card tone="hero" container="teal">
            <Text variant="caption" tone="onTealContainer">
              Today looks like
            </Text>
            <Text variant="display" tone="onTealContainer">
              Gentle
            </Text>
          </Card>
          <Card tone="hero" container="mind">
            <Text bold tone="onMindContainer">
              Mind container
            </Text>
          </Card>
          <Card tone="hero" container="amber">
            <Text bold tone="onAmberContainer">
              Amber container
            </Text>
          </Card>
          <Card tone="hero" container="severe">
            <Text bold tone="onSevereContainer">
              Severe container
            </Text>
          </Card>
          <Card tone="accent">
            <Text bold tone="onTeal">
              Accent card
            </Text>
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
          <View style={local.wrap}>
            {TAGS.map((k) => (
              <Tag key={k} kind={k} />
            ))}
            <Tag kind="moved" label="Moved to tomorrow" icon="forward" />
          </View>
        </Section>
        <Section title="TopAppBar">
          <Card tone="outlined">
            <TopAppBar
              eyebrow="Sunday 6 December"
              title="Good morning"
              onBack={noop}
              actions={[
                { label: 'Reminders', icon: 'bell', onPress: noop },
                { label: 'Settings', icon: 'settings', onPress: noop },
              ]}
            />
          </Card>
        </Section>
        <Section title="ListItem">
          <Card tone="tonal" style={local.flush}>
            <ListItem icon="medication" title="Medication" supporting="3 active" onPress={noop} />
            <ListItem
              icon="allergies"
              title="Allergies"
              supporting="Penicillin"
              trailing={<Tag kind="essential" />}
            />
            <ListItem icon="careTeam" title="Care team" supporting="2 people" onPress={noop} />
          </Card>
        </Section>
        <Section title="SectionHeader">
          <SectionHeader title="Next up" supporting="From your plan" trailing="3 steps" />
        </Section>
        <Section title="StatTile">
          <View style={local.grid}>
            <StatTile label="Pain today" value="6 of 10" supporting="Moderate" />
            <StatTile label="Energy" value="Okay" />
          </View>
        </Section>
        <Section title="ProgressRing">
          <View style={local.grid}>
            <ProgressRing
              progress={0.5}
              value="4"
              caption="of 8 points"
              accessibilityLabel="4 of 8 points used"
            />
            <ProgressRing
              progress={1}
              over
              value="9"
              caption="over by 1"
              accessibilityLabel="9 of 8 points used, over by 1"
            />
          </View>
        </Section>
        <Section title="Snackbar">
          <Snackbar message="Moved to tomorrow." actionLabel="Undo" onAction={noop} />
        </Section>
        <Section title="EmptyState">
          <Card tone="outlined">
            <EmptyState
              title="Nothing here yet"
              body="Patterns appear after a few days of check-ins. No rush."
              actionLabel="Check in"
              onAction={noop}
            />
          </Card>
        </Section>
        <Section title="Skeleton">
          <SkeletonList rows={2} />
        </Section>
        <Section title="BottomSheet">
          <Button title="Open the sheet" variant="tonal" onPress={() => setSheet(true)} />
        </Section>
        <Section title="Fab">
          <View style={local.stage}>
            <Fab label="Log pain" icon="plus" onPress={noop} bottomOffset={0} />
          </View>
        </Section>
        <Section title="NavigationBar">
          <View style={local.tabWrap}>
            <NavigationBar
              items={tabs.map((label, i) => ({
                key: label,
                label,
                icon: icons[i]!,
                active: tab === i,
                onPress: () => setTab(i),
              }))}
            />
          </View>
        </Section>
        <Section title="TabBar (old, removed in Phase B)">
          <View style={local.tabWrap}>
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
        <Section title="Icons">
          <View style={local.wrap}>
            {ICON_NAMES.map((n) => (
              <Icon key={n} name={n} />
            ))}
          </View>
        </Section>
      </ScrollView>
      <BottomSheet
        visible={sheet}
        onClose={() => setSheet(false)}
        title="Log pain"
        footer={<Button title="Save" onPress={() => setSheet(false)} />}
      >
        <Text>Sheet content scrolls; the Save bar stays in thumb reach.</Text>
      </BottomSheet>
    </View>
  );
}

/** Hidden developer screen (/dev/gallery). Not linked from the UI; dev builds only. */
export default function Gallery() {
  const [theme, setTheme] = useState<Exclude<ThemeMode, 'system'>>('light');
  if (!__DEV__) return <Redirect href="/" />;
  return (
    <ThemeProvider mode={theme}>
      <GalleryBody theme={theme} setTheme={setTheme} />
    </ThemeProvider>
  );
}
