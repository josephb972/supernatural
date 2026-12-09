import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { DAY_MODES, type DayMode } from '@/db/models';
import { useCalendar } from '@/lib/calendar/context';
import { formatClock, formatDayLong } from '@/lib/dates';
import { useNow, useRepositories, useToday } from '@/lib/repositories';
import {
  Button,
  Card,
  EmptyState,
  Icon,
  type IconName,
  makeStyles,
  MIN_TOUCH,
  ProgressRing,
  radius,
  Screen,
  SectionHeader,
  SegmentedControl,
  SkeletonList,
  Snackbar,
  space,
  Tag,
  Text,
  TopAppBar,
  useTheme,
  type TagKind,
} from '@/ui';

import { AddItemForm } from './AddItemForm';
import { getChoice, type CalendarChoice } from './calendarSync';
import { splitBudget, usageByDemand } from './demandBudget';
import { loadDone, setDone } from './done';
import { lowerMode, type PlannedItem } from './engine';
import { MODE_NAME, MODE_SHORT } from './modes';
import { buildPlan, withLightenFrom, withMode, withPinned, type BuiltPlan } from './service';
import { calendarStrings as cal, planStrings as t } from './strings';
import { nowPosition } from './timeline';

type Props = {
  /** Opens the check-in when there is none yet today. */
  onOpenCheckIn: () => void;
  /** Opens the calendar explainer. */
  onOpenCalendar?: () => void;
  /** Shows the floating Log pain button when given. */
  onLogPain?: () => void;
};

const ORDER_SIZE = 32;
const RAIL_W = 32;
const LINE_W = 3;
const NOW_DOT = 16;
const BAR_HEIGHT = 12;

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

const DEMAND_ICON: Record<PlannedItem['demand'], IconName> = {
  physical: 'effortPhysical',
  attention: 'effortAttention',
  emotional: 'effortEmotional',
  rest: 'effortRest',
};

const useStyles = makeStyles((c) => ({
  step: {
    width: ORDER_SIZE,
    height: ORDER_SIZE,
    borderRadius: ORDER_SIZE / 2,
    backgroundColor: c.teal,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepDone: { backgroundColor: c.tealContainer, borderWidth: 2, borderColor: c.tealText },
  line: { width: LINE_W, flex: 1, backgroundColor: c.border },
  nowDot: {
    width: NOW_DOT,
    height: NOW_DOT,
    backgroundColor: c.amber,
    borderWidth: 2,
    borderColor: c.ink,
    transform: [{ rotate: '45deg' }],
  },
  nowText: { color: c.ink },
  track: {
    height: BAR_HEIGHT,
    borderRadius: radius.pill,
    backgroundColor: c.surfaceHigh,
    overflow: 'hidden',
  },
  fill: { height: '100%', backgroundColor: c.tealText },
  fillOver: { backgroundColor: c.severeText },
  doneBtn: {
    minWidth: MIN_TOUCH,
    minHeight: MIN_TOUCH,
    alignItems: 'center',
    justifyContent: 'center',
  },
}));

const local = StyleSheet.create({
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', gap: space.md },
  budgetRow: { flexDirection: 'row', alignItems: 'center', gap: space.xl },
  grow: { flex: 1, gap: space.xs },
  timelineRow: { flexDirection: 'row', gap: space.md },
  rail: { width: RAIL_W, alignItems: 'center' },
  nowRow: { flexDirection: 'row', gap: space.md, alignItems: 'center', minHeight: MIN_TOUCH / 2 },
  nowRail: { width: RAIL_W, alignItems: 'center', justifyContent: 'center' },
  itemCard: { flex: 1, marginBottom: space.md },
  itemTop: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  itemBody: { flex: 1, gap: space.xs },
  itemMeta: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: space.sm },
  metaCost: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  demandRow: { gap: space.xs },
  sectionGap: { gap: space.md },
  movedHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  gap: { gap: space.md },
});

export function PlanScreen({ onOpenCheckIn, onOpenCalendar, onLogPain }: Props) {
  const repos = useRepositories();
  const now = useNow();
  const port = useCalendar();
  const [choice, setChoiceState] = useState<CalendarChoice>(null);
  const today = useToday();
  const [built, setBuilt] = useState<BuiltPlan | null>(null);
  const [done, setDoneState] = useState<ReadonlySet<string>>(new Set());
  const [message, setMessage] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [movedOpen, setMovedOpen] = useState(true);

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
    Promise.all([
      buildPlan(repos, today, undefined, port),
      getChoice(repos),
      loadDone(repos, today),
    ])
      .then(([b, c, d]) => {
        if (cancelled) return;
        setChoiceState(c);
        setDoneState(d);
        setBuilt(b);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [repos, today, port]);

  async function toggleDone(item: PlannedItem) {
    setDoneState(await setDone(repos, today, item.id, !done.has(item.id)));
  }

  const header = <TopAppBar eyebrow={formatDayLong(today)} title={t.title} />;
  const fab = onLogPain
    ? { label: t.logPain, icon: 'plus' as const, onPress: onLogPain }
    : undefined;

  if (failed) {
    return (
      <Screen header={header} fab={fab}>
        <Text accessibilityRole="alert">{t.loadError}</Text>
        <Button title={t.retry} onPress={() => void run()} />
      </Screen>
    );
  }
  if (!built) {
    return (
      <Screen header={header} fab={fab}>
        <SkeletonList rows={4} />
      </Screen>
    );
  }

  if (built.kind === 'no-checkin') {
    return (
      <Screen header={header} fab={fab}>
        <EmptyState
          title={t.noCheckInTitle}
          body={t.noCheckIn}
          actionLabel={t.openCheckIn}
          onAction={onOpenCheckIn}
        />
      </Screen>
    );
  }

  const { result } = built;
  const pools = splitBudget(result.budget, built.checkIn.body, built.checkIn.mind);
  const demandUse = usageByDemand(result.items, pools);
  const physicalMore = pools.physical > pools.attention;
  const mindMore = pools.attention > pools.physical;
  const nowAt = nowPosition(result.items, now());

  return (
    <Screen header={header} fab={fab}>
      <Text tone="muted">{t.subtitle(MODE_NAME[result.mode])}</Text>

      <SegmentedControl<DayMode>
        accessibilityLabel={t.modeSwitch}
        value={result.mode}
        options={DAY_MODES.map((m) => ({ value: m, label: MODE_SHORT[m] }))}
        onChange={(m) => void run(withMode(m))}
      />

      <Card>
        <View style={local.budgetRow}>
          <ProgressRing
            progress={result.budget > 0 ? result.used / result.budget : 0}
            over={result.used > result.budget}
            value={String(result.used)}
            caption={`of ${result.budget} points`}
            accessibilityLabel={t.budget}
            valueText={t.budgetValue(result.used, result.budget)}
            size={104}
          />
          <View style={local.grow}>
            <Text bold>{t.budget}</Text>
            <Text bold>{t.budgetValue(result.used, result.budget)}</Text>
            {result.reserve > 0 && (
              <Text size="small" tone="muted">
                {t.reserve(result.reserve)}
              </Text>
            )}
          </View>
        </View>
      </Card>

      <DemandCard demandUse={demandUse} physicalMore={physicalMore} mindMore={mindMore} />

      <Card tone="hero">
        <Text accessibilityRole="header" size="small" bold tone="onTealContainer">
          {t.whyHeading}
        </Text>
        <Text tone="onTealContainer">{result.why}</Text>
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

      <View style={local.sectionGap}>
        <SectionHeader title={t.today} />
        {result.items.length === 0 ? (
          <Text tone="muted">{t.empty}</Text>
        ) : (
          <>
            <Text size="small" tone="muted">
              {t.orderHint}
            </Text>
            <View>
              {result.items.map((i, n) => (
                <View key={i.id}>
                  {n === nowAt && <NowMarker time={formatClock(now())} />}
                  <ItemRow
                    item={i}
                    order={n + 1}
                    last={n === result.items.length - 1 && nowAt < result.items.length}
                    done={done.has(i.id)}
                    onToggleDone={() => void toggleDone(i)}
                  />
                </View>
              ))}
              {nowAt === result.items.length && <NowMarker time={formatClock(now())} />}
            </View>
          </>
        )}
      </View>

      {result.moved.length > 0 && (
        <View style={local.sectionGap}>
          <View style={local.movedHead}>
            <Text variant="title" accessibilityRole="header">
              {t.movedHeading}
            </Text>
            <MovedToggle open={movedOpen} onPress={() => setMovedOpen((o) => !o)} />
          </View>
          {!movedOpen && <Text tone="muted">{t.movedCount(result.moved.length)}</Text>}
          {movedOpen &&
            result.moved.map((m) => (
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
        </View>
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

      {message && <Snackbar message={message} onDismiss={() => setMessage(null)} />}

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

function DemandCard({
  demandUse,
  physicalMore,
  mindMore,
}: {
  demandUse: ReturnType<typeof usageByDemand>;
  physicalMore: boolean;
  mindMore: boolean;
}) {
  const styles = useStyles();
  return (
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
          <View key={u.demand} style={local.demandRow}>
            <Text accessible accessibilityLabel={text} bold={u.over > 0}>
              {text}
            </Text>
            <View
              accessible
              accessibilityRole="progressbar"
              accessibilityLabel={name}
              accessibilityValue={{ text }}
              style={styles.track}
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
  );
}

function MovedToggle({ open, onPress }: { open: boolean; onPress: () => void }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={open ? t.movedHide : t.movedShow}
      accessibilityState={{ expanded: open }}
      onPress={onPress}
      style={styles.doneBtn}
    >
      <Icon name={open ? 'chevronUp' : 'chevronDown'} color={colors.ink} />
    </Pressable>
  );
}

/** A diamond on the rail plus the word "Now": shape and text, never colour alone. */
function NowMarker({ time }: { time: string }) {
  const styles = useStyles();
  return (
    <View accessible accessibilityLabel={t.nowLabel(time)} style={local.nowRow}>
      <View style={local.nowRail}>
        <View style={styles.nowDot} />
      </View>
      <Text size="small" bold style={styles.nowText}>
        {`${t.now} · ${time}`}
      </Text>
    </View>
  );
}

function ItemRow({
  item,
  order,
  last,
  done,
  onToggleDone,
}: {
  item: PlannedItem;
  order: number;
  last: boolean;
  done: boolean;
  onToggleDone: () => void;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  const tag = tagFor(item);
  const cost =
    item.costPoints !== item.originalCost
      ? `${t.points(item.costPoints)} (${t.wasPoints(item.originalCost)})`
      : t.points(item.costPoints);
  const label = [
    t.step(order),
    item.title,
    item.note,
    TAG_LABEL[tag],
    cost,
    done ? t.doneNote : null,
  ]
    .filter(Boolean)
    .join(', ');
  return (
    <View style={local.timelineRow}>
      <View style={local.rail}>
        <View style={[styles.step, done && styles.stepDone]}>
          {done ? (
            <Icon name="check" size={18} color={colors.tealText} />
          ) : (
            <Text bold tone="onTeal">
              {String(order)}
            </Text>
          )}
        </View>
        {!last ? <View style={styles.line} /> : null}
      </View>
      <Card style={local.itemCard}>
        <View style={local.itemTop}>
          <View accessible accessibilityLabel={label} style={local.itemBody}>
            <Text bold>{item.title}</Text>
            {item.note && (
              <Text size="small" tone="muted">
                {item.note}
              </Text>
            )}
            <View style={local.itemMeta}>
              <Tag kind={tag} />
              <View style={local.metaCost}>
                <Icon name={DEMAND_ICON[item.demand]} size={16} color={colors.muted} />
                <Text size="small" tone="muted">
                  {cost}
                </Text>
              </View>
            </View>
          </View>
          <Pressable
            accessibilityRole="checkbox"
            accessibilityLabel={t.doneLabel(item.title)}
            accessibilityState={{ checked: done }}
            onPress={onToggleDone}
            style={styles.doneBtn}
          >
            <Icon
              name={done ? 'checkCircle' : 'circleOutline'}
              size={28}
              color={done ? colors.tealText : colors.controlBorder}
            />
          </Pressable>
        </View>
      </Card>
    </View>
  );
}
