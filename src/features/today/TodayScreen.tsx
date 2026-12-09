import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { MedicationPicker, RestTimer, FlareHome } from '@/features/flare/FlareHome';
import { shouldOfferFlare } from '@/features/flare/rules';
import {
  dismissFlareOffer,
  flareOfferDismissed,
  isFlareActive,
  setFlareActive,
} from '@/features/flare/store';
import { flareStrings } from '@/features/flare/strings';
import { MODE_NAME, MODE_SHORT, MODE_TEXT } from '@/features/plan/modes';
import type { PlannedItem } from '@/features/plan/engine';
import { loadDone, setDone } from '@/features/plan/done';
import { buildPlan, type BuiltPlan } from '@/features/plan/service';
import { useNotifications } from '@/features/reminders/context';
import { syncReminders } from '@/features/reminders/service';
import { useCalendar } from '@/lib/calendar/context';
import { addDays, formatClock, formatDayLong } from '@/lib/dates';
import { useNow, useRepositories, useToday } from '@/lib/repositories';
import {
  ActionChip,
  BottomSheet,
  Button,
  Card,
  Icon,
  type IconName,
  makeStyles,
  ProgressRing,
  radius,
  Screen,
  SectionHeader,
  SkeletonList,
  Snackbar,
  space,
  Tag,
  Text,
  TopAppBar,
  useTheme,
  MIN_TOUCH,
} from '@/ui';

import { greetingFor } from './greeting';
import { nextUp } from './nextUp';
import { todayStrings as t } from './strings';

type Props = {
  /** Opens the check-in. */
  onCheckIn: () => void;
  /** Opens the Plan tab. */
  onOpenPlan: () => void;
  onOpenReminders: () => void;
  onOpenSettings?: () => void;
  /** Opens the pain log. `simple` is the region-and-strength version used in flare mode. */
  onLogPain: (simple: boolean) => void;
  /** Opens the pain log on its mood row. Falls back to the normal log. */
  onLogMood?: () => void;
  /** Bump to reload (the route does this when the tab comes back into view). */
  refreshKey?: number;
};

const DEMAND_ICON: Record<PlannedItem['demand'], IconName> = {
  physical: 'effortPhysical',
  attention: 'effortAttention',
  emotional: 'effortEmotional',
  rest: 'effortRest',
};

function iconFor(i: PlannedItem): IconName {
  return i.kind === 'medication' ? 'medication' : DEMAND_ICON[i.demand];
}

const useStyles = makeStyles((c) => ({
  switchOn: { backgroundColor: c.tealContainer },
  switchOff: { backgroundColor: c.surfaceHigh },
  iconBox: {
    width: ICON_BOX,
    height: ICON_BOX,
    borderRadius: radius.pill,
    backgroundColor: c.tealContainer,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));

const ICON_BOX = 48;

const local = StyleSheet.create({
  chipRow: { flexDirection: 'row' },
  chipRowFlare: { paddingHorizontal: space.xl, paddingBottom: space.sm, flexDirection: 'row' },
  switch: {
    minHeight: MIN_TOUCH,
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    justifyContent: 'center',
  },
  switchInner: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  ringRow: { flexDirection: 'row', alignItems: 'center', gap: space.xl },
  grow: { flex: 1, gap: space.xs },
  nextRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  sectionGap: { gap: space.md },
});

/** Calm toggle near the top: always visible, never hidden in a menu. */
function FlareSwitch({ on, onChange }: { on: boolean; onChange: (v: boolean) => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={flareStrings.switchLabel}
      accessibilityHint={flareStrings.switchHint}
      accessibilityState={{ checked: on }}
      onPress={() => onChange(!on)}
      style={[local.switch, on ? styles.switchOn : styles.switchOff]}
    >
      <View style={local.switchInner}>
        <Icon name={on ? 'check' : 'effortEmotional'} size={20} color={colors.ink} />
        <Text bold>{on ? t.flare.chipOn : t.flare.chipOff}</Text>
      </View>
    </Pressable>
  );
}

type Sheet = null | 'medication' | 'rest';

/**
 * The Today tab: a home that shows state. Greeting, how today looks, what is next, quick logging.
 * In Flare mode it is just three huge buttons and help. No streaks, no counts of days missed.
 */
export function TodayScreen({
  onCheckIn,
  onOpenPlan,
  onOpenReminders,
  onOpenSettings,
  onLogPain,
  onLogMood,
  refreshKey = 0,
}: Props) {
  const styles = useStyles();
  const repos = useRepositories();
  const port = useNotifications();
  const calendar = useCalendar();
  const now = useNow();
  const today = useToday();
  const [flare, setFlare] = useState<boolean | null>(null);
  const [offer, setOffer] = useState(false);
  const [built, setBuilt] = useState<BuiltPlan | null>(null);
  const [done, setDoneState] = useState<ReadonlySet<string>>(new Set());
  const [failed, setFailed] = useState(false);
  const [marked, setMarked] = useState<{ id: string; title: string } | null>(null);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [retryKey, setRetryKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const [on, dismissed, checkIns, pain, plan, doneIds] = await Promise.all([
        isFlareActive(repos),
        flareOfferDismissed(repos, today),
        repos.checkIns.range(addDays(today, -2), today),
        repos.painEntries.listBetween(addDays(today, -2), today),
        buildPlan(repos, today, undefined, calendar).catch(() => null),
        loadDone(repos, today),
      ]);
      if (cancelled) return;
      setFlare(on);
      setOffer(!on && !dismissed && shouldOfferFlare(today, checkIns, pain));
      setDoneState(doneIds);
      setFailed(plan === null);
      setBuilt(plan);
    })().catch(() => {
      if (cancelled) return;
      setFlare(false);
      setFailed(true);
    });
    return () => {
      cancelled = true;
    };
  }, [repos, today, calendar, refreshKey, retryKey]);

  async function setMode(on: boolean) {
    setFlare(on);
    setOffer(false);
    await setFlareActive(repos, on);
    // Non-essential reminders stop in flare mode and come back when it ends.
    if (port) await syncReminders(repos, port, now()).catch(() => null);
  }

  async function markDone(item: PlannedItem, value: boolean) {
    setDoneState(await setDone(repos, today, item.id, value));
    setMarked(value ? { id: item.id, title: item.title } : null);
  }

  const header = (
    <TopAppBar
      eyebrow={formatDayLong(today)}
      title={greetingFor(new Date(now()).getHours())}
      actions={
        flare
          ? []
          : [
              { label: t.reminders, icon: 'bell', onPress: onOpenReminders },
              ...(onOpenSettings
                ? [{ label: t.settings, icon: 'settings' as const, onPress: onOpenSettings }]
                : []),
            ]
      }
    />
  );

  if (flare === null) {
    return (
      <Screen header={header}>
        <SkeletonList rows={3} />
      </Screen>
    );
  }

  const switchRow = (
    <View style={flare ? local.chipRowFlare : local.chipRow}>
      <FlareSwitch on={flare} onChange={(v) => void setMode(v)} />
    </View>
  );

  if (flare) {
    return (
      <Screen header={header} scroll={false}>
        {switchRow}
        <FlareHome onLogPain={() => onLogPain(true)} onLeave={() => void setMode(false)} />
      </Screen>
    );
  }

  const plan = built?.kind === 'plan' ? built : null;
  const next = plan ? nextUp(plan.result.items, done, now()) : null;

  return (
    <Screen
      header={header}
      fab={{ label: t.logPain, icon: 'plus', onPress: () => onLogPain(false) }}
    >
      {switchRow}

      {offer && (
        <Card tone="outlined">
          <Text accessibilityRole="header" bold>
            {flareStrings.offer.heading}
          </Text>
          <Text>{flareStrings.offer.body}</Text>
          <Button title={flareStrings.offer.yes} onPress={() => void setMode(true)} />
          <Button
            title={flareStrings.offer.no}
            variant="quiet"
            onPress={() => {
              setOffer(false);
              void dismissFlareOffer(repos, today);
            }}
          />
        </Card>
      )}

      {built === null && !failed && <SkeletonList rows={3} />}

      {failed && (
        <Card tone="outlined">
          <Text accessibilityRole="alert">{t.loadError}</Text>
          <Button title={t.retry} variant="secondary" onPress={() => setRetryKey((k) => k + 1)} />
        </Card>
      )}

      {built?.kind === 'no-checkin' && (
        <Card tone="hero">
          <Text variant="title" accessibilityRole="header" tone="onTealContainer">
            {t.hero.noneTitle}
          </Text>
          <Text tone="onTealContainer">{t.hero.noneBody}</Text>
          <Button title={t.hero.checkIn} onPress={onCheckIn} />
        </Card>
      )}

      {plan && (
        <Card
          tone="hero"
          accessible
          accessibilityLabel={`${t.hero.heading} ${MODE_NAME[plan.result.mode]}. ${t.hero.pointsLabel(plan.result.used, plan.result.budget)}. ${MODE_TEXT[plan.result.mode]}`}
        >
          <View style={local.ringRow}>
            <View style={local.grow}>
              <Text variant="caption" tone="onTealContainer">
                {t.hero.heading}
              </Text>
              <Text variant="display" tone="onTealContainer">
                {MODE_SHORT[plan.result.mode]}
              </Text>
              <Text tone="onTealContainer">{MODE_TEXT[plan.result.mode]}</Text>
            </View>
            <ProgressRing
              progress={plan.result.budget > 0 ? plan.result.used / plan.result.budget : 0}
              over={plan.result.used > plan.result.budget}
              value={String(plan.result.used)}
              caption={t.hero.points(plan.result.budget)}
              accessibilityLabel={t.hero.pointsLabel(plan.result.used, plan.result.budget)}
              size={104}
            />
          </View>
        </Card>
      )}
      {plan && (
        <Button
          title={t.hero.change}
          accessibilityHint={undefined}
          variant="quiet"
          onPress={onCheckIn}
        />
      )}

      {plan && next && (
        <View style={local.sectionGap}>
          <SectionHeader
            title={t.next.heading}
            trailing={next.remaining > 0 ? t.next.left(next.remaining) : undefined}
          />
          <Card>
            {next.item ? (
              <>
                <View style={local.nextRow}>
                  <View style={styles.iconBox}>
                    <Icon name={iconFor(next.item)} size={24} />
                  </View>
                  <View style={local.grow}>
                    <Text bold size="large">
                      {next.item.title}
                    </Text>
                    <Text size="small" tone="muted">
                      {next.item.startAt === null
                        ? t.next.anytime
                        : t.next.at(formatClock(next.item.startAt))}
                    </Text>
                  </View>
                  {next.item.status !== 'kept' && <Tag kind={next.item.status} />}
                </View>
                <Button
                  title={t.next.done}
                  accessibilityLabel={t.next.doneLabel(next.item.title)}
                  variant="tonal"
                  icon="check"
                  onPress={() => void markDone(next.item!, true)}
                />
              </>
            ) : (
              <Text>{next.allDone ? t.next.allDone : t.next.nothing}</Text>
            )}
            <Button title={t.next.openPlan} variant="quiet" onPress={onOpenPlan} />
          </Card>
          {marked && (
            <Snackbar
              message={t.next.marked(marked.title)}
              actionLabel={t.next.undo}
              onAction={() => {
                const item = plan.result.items.find((i) => i.id === marked.id);
                if (item) void markDone(item, false);
              }}
            />
          )}
        </View>
      )}

      <View style={local.sectionGap}>
        <SectionHeader title={t.quick.heading} />
        <View style={local.wrap}>
          <ActionChip label={t.quick.pain} icon="effortPhysical" onPress={() => onLogPain(false)} />
          <ActionChip
            label={t.quick.mood}
            icon="mood"
            onPress={onLogMood ?? (() => onLogPain(false))}
          />
          <ActionChip
            label={t.quick.medication}
            icon="medication"
            onPress={() => setSheet('medication')}
          />
          <ActionChip label={t.quick.rest} icon="effortRest" onPress={() => setSheet('rest')} />
        </View>
      </View>

      <BottomSheet
        visible={sheet === 'medication'}
        onClose={() => setSheet(null)}
        title={t.quick.medicationSheet}
      >
        <MedicationPicker onBack={() => setSheet(null)} />
      </BottomSheet>
      <BottomSheet
        visible={sheet === 'rest'}
        onClose={() => setSheet(null)}
        title={t.quick.restSheet}
      >
        <RestTimer onBack={() => setSheet(null)} />
      </BottomSheet>
    </Screen>
  );
}
