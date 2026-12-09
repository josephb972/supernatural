import { useCallback, useEffect, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { DAY_MODES, type DayMode } from '@/db/models';
import { splitBudget, usageByDemand } from './demandBudget';
import { formatClock, formatDayLong } from '@/lib/dates';
import { useCalendar } from '@/lib/calendar/context';
import { useNow, useRepositories, useToday } from '@/lib/repositories';
import {
  Button,
  Card,
  colors,
  radius,
  SegmentedControl,
  space,
  Tag,
  Text,
  type TagKind,
} from '@/ui';

import { lowerMode, type PlannedItem } from './engine';
import { MODE_NAME, MODE_SHORT } from './modes';
import { buildPlan, withLightenFrom, withMode, withPinned, type BuiltPlan } from './service';
import { AddItemForm } from './AddItemForm';
import { getChoice, type CalendarChoice } from './calendarSync';
import { calendarStrings as cal, planStrings as t } from './strings';

type Props = {
  /** Opens the check-in when there is none yet today. */
  onOpenCheckIn: () => void;
  /** Opens the calendar explainer. */
  onOpenCalendar?: () => void;
  /** Changes each time the tab is shown, so the plan is rebuilt from the latest check-in. */
  refreshToken?: number;
};

const BAR_HEIGHT = 14;
const ORDER_SIZE = 32;

function tagFor(i: PlannedItem): TagKind {
  if (i.synthetic) return 'essential';
  if (i.status === 'kept' && i.essential) return 'essential';
  return i.status;
}

const TAG_LABEL: Record<TagKind, string> = {
  essential: 'Essential',
  kept: 'Kept',
  shortened: 'Shortened',
  moved: 'Moved',
  optional: 'Optional',
  bonus: 'Bonus',
};

export function PlanScreen({ onOpenCheckIn, onOpenCalendar, refreshToken = 0 }: Props) {
  const repos = useRepositories();
  const now = useNow();
  const port = useCalendar();
  const [choice, setChoiceState] = useState<CalendarChoice>(null);
  const today = useToday();
  const [built, setBuilt] = useState<BuiltPlan | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);

  const run = useCallback(
    async (patch?: Parameters<typeof buildPlan>[2], then?: string) => {
      setBusy(true);
      try {
        const b = await buildPlan(repos, today, patch, port);
        setBuilt(b);
        setFailed(false);
        setMessage(then ?? null);
      } catch {
        setFailed(true);
      } finally {
        setBusy(false);
      }
    },
    [repos, today, port],
  );

  useEffect(() => {
    let cancelled = false;
    buildPlan(repos, today, undefined, port)
      .then(async (b) => {
        const c = await getChoice(repos);
        if (cancelled) return;
        setChoiceState(c);
        setBuilt(b);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [repos, today, port, refreshToken]);

  if (failed) {
    return (
      <Screen>
        <Text accessibilityRole="alert">{t.loadError}</Text>
        <Button title={t.retry} onPress={() => void run()} />
      </Screen>
    );
  }
  if (!built) return <Screen>{null}</Screen>;

  if (built.kind === 'no-checkin') {
    return (
      <Screen>
        <Header subtitle={t.noCheckIn} />
        <Button title={t.openCheckIn} onPress={onOpenCheckIn} />
      </Screen>
    );
  }

  const { result } = built;
  const pools = splitBudget(result.budget, built.checkIn.body, built.checkIn.mind);
  const demandUse = usageByDemand(result.items, pools);
  const physicalMore = pools.physical > pools.attention;
  const mindMore = pools.attention > pools.physical;
  const pct = Math.min(100, Math.round((result.used / result.budget) * 100));

  return (
    <Screen>
      <Header subtitle={t.subtitle(MODE_NAME[result.mode])} />

      <SegmentedControl<DayMode>
        accessibilityLabel={t.modeSwitch}
        value={result.mode}
        options={DAY_MODES.map((m) => ({ value: m, label: MODE_SHORT[m] }))}
        onChange={(m) => void run(withMode(m))}
      />

      <Card>
        <View style={styles.rowBetween}>
          <Text bold>{t.budget}</Text>
          <Text bold>{t.budgetValue(result.used, result.budget)}</Text>
        </View>
        <View
          accessible
          accessibilityRole="progressbar"
          accessibilityLabel={t.budget}
          accessibilityValue={{ text: t.budgetValue(result.used, result.budget) }}
          style={styles.track}
        >
          <View style={[styles.fill, { width: `${pct}%` }]} />
        </View>
        {result.reserve > 0 && (
          <Text size="small" tone="muted">
            {t.reserve(result.reserve)}
          </Text>
        )}
      </Card>

      <Card>
        <Text accessibilityRole="header" bold>
          {t.demandHeading}
        </Text>
        {demandUse.map((u) => {
          const name = t.demandNames[u.demand];
          const pct =
            u.pool > 0 ? Math.min(100, Math.round((u.used / u.pool) * 100)) : u.used > 0 ? 100 : 0;
          const text =
            t.demandUse(name, u.used, u.pool) + (u.over > 0 ? `, ${t.demandOver(u.over)}` : '');
          return (
            <View key={u.demand} style={styles.demandRow}>
              <Text accessible accessibilityLabel={text} bold={u.over > 0}>
                {text}
              </Text>
              <View
                accessible
                accessibilityRole="progressbar"
                accessibilityLabel={name}
                accessibilityValue={{ text }}
                style={styles.trackSmall}
              >
                <View style={[styles.fill, u.over > 0 && styles.fillOver, { width: `${pct}%` }]} />
              </View>
            </View>
          );
        })}
        <Text size="small" tone="muted">
          {t.demandSplit(physicalMore, mindMore)}
        </Text>
      </Card>

      <Card tone="accent">
        <Text accessibilityRole="header" size="small" bold tone="onTeal">
          {t.whyHeading}
        </Text>
        <Text tone="onTeal">{result.why}</Text>
      </Card>

      {result.notes.length > 0 && (
        <Card>
          <Text accessibilityRole="header" bold>
            {t.notes}
          </Text>
          {result.notes.map((n) => (
            <Text key={n}>{n}</Text>
          ))}
        </Card>
      )}

      <Text accessibilityRole="header" size="large" bold>
        {t.today}
      </Text>
      {result.items.length === 0 ? (
        <Text tone="muted">{t.empty}</Text>
      ) : (
        <>
          <Text size="small" tone="muted">
            {t.orderHint}
          </Text>
          {result.items.map((i, n) => (
            <ItemRow key={i.id} item={i} order={n + 1} />
          ))}
        </>
      )}

      {result.moved.length > 0 && (
        <>
          <Text accessibilityRole="header" size="large" bold>
            {t.movedHeading}
          </Text>
          {result.moved.map((m) => (
            <Card key={m.id}>
              <Text bold>{m.title}</Text>
              <Text>
                {t.movedTo(
                  formatDayLong(m.day ?? ''),
                  m.startAt === null ? null : formatClock(m.startAt),
                )}
              </Text>
              <Button
                variant="secondary"
                title={t.undo}
                accessibilityLabel={t.undoLabel(m.title)}
                disabled={busy}
                onPress={() => void run(withPinned(m.id), t.undone(m.title))}
              />
            </Card>
          ))}
        </>
      )}

      <AddItemForm day={today} onAdded={() => void run()} />

      {port && choice !== 'allowed' && onOpenCalendar && (
        <Card>
          <Text>{cal.card}</Text>
          <Button variant="secondary" title={cal.connect} onPress={onOpenCalendar} />
        </Card>
      )}
      {built.calendar === 'revoked' && <Text tone="muted">{cal.revoked}</Text>}
      {built.calendar === 'error' && <Text tone="muted">{cal.failed}</Text>}

      {message && (
        <Text accessibilityRole="alert" accessibilityLiveRegion="polite" bold tone="teal">
          {message}
        </Text>
      )}

      <Button
        variant="secondary"
        title={t.lighten}
        accessibilityHint={t.lightenHint}
        disabled={busy}
        onPress={() => {
          if (result.mode === 'rest') {
            setMessage(t.lightest);
            return;
          }
          void run(withLightenFrom(lowerMode(result.mode), now()));
        }}
      />
    </Screen>
  );
}

function Screen({ children }: { children?: React.ReactNode }) {
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {children}
    </ScrollView>
  );
}

function Header({ subtitle }: { subtitle: string }) {
  return (
    <View style={styles.header}>
      <Text accessibilityRole="header" size="title" bold>
        {t.title}
      </Text>
      <Text tone="muted">{subtitle}</Text>
    </View>
  );
}

function ItemRow({ item, order }: { item: PlannedItem; order: number }) {
  const tag = tagFor(item);
  const cost =
    item.costPoints !== item.originalCost
      ? `${t.points(item.costPoints)} (${t.wasPoints(item.originalCost)})`
      : t.points(item.costPoints);
  const label = [t.step(order), item.title, item.note, TAG_LABEL[tag], cost]
    .filter(Boolean)
    .join(', ');
  return (
    <Card accessible accessibilityLabel={label} style={styles.item}>
      <View accessible={false} style={styles.order}>
        <Text bold tone="onTeal">
          {String(order)}
        </Text>
      </View>
      <View style={styles.itemBody}>
        <Text bold>{item.title}</Text>
        {item.note && (
          <Text size="small" tone="muted">
            {item.note}
          </Text>
        )}
      </View>
      <View style={styles.itemEnd}>
        <Tag kind={tag} />
        <Text size="small" tone="muted">
          {cost}
        </Text>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: space.xxl, gap: space.lg },
  header: { gap: space.xs },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', gap: space.md },
  track: {
    height: BAR_HEIGHT,
    borderRadius: radius.pill,
    backgroundColor: colors.border,
    borderWidth: 1,
    borderColor: colors.controlBorder,
    overflow: 'hidden',
  },
  fill: { height: '100%', backgroundColor: colors.teal },
  item: { flexDirection: 'row', alignItems: 'flex-start', gap: space.md },
  order: {
    width: ORDER_SIZE,
    height: ORDER_SIZE,
    borderRadius: ORDER_SIZE / 2,
    backgroundColor: colors.teal,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  demandRow: { gap: space.xs },
  trackSmall: {
    height: BAR_HEIGHT - 4,
    borderRadius: radius.pill,
    backgroundColor: colors.border,
    borderWidth: 1,
    borderColor: colors.controlBorder,
    overflow: 'hidden',
  },
  fillOver: { backgroundColor: colors.severe },
  itemBody: { flex: 1, gap: space.xs },
  itemEnd: { alignItems: 'flex-end', gap: space.xs },
});
