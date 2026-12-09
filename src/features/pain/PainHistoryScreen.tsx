import { useCallback, useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';

import type { DayString, PainEntry, PainType } from '@/db/models';
import { addDays, formatClock, formatDayLong } from '@/lib/dates';
import { useRepositories, useToday } from '@/lib/repositories';
import {
  Button,
  Card,
  Chip,
  colors,
  MIN_TOUCH,
  painLabel,
  radius,
  SegmentedControl,
  space,
  Text,
} from '@/ui';

import { regionLabel } from './form';
import {
  areaTrends,
  bandOf,
  filterChoices,
  filterEntries,
  groupByDay,
  hasFilters,
  NO_FILTERS,
  rangeTotals,
  weekStrip,
  type Band,
  type Filters,
} from './history';
import { historyStrings as h } from './historyStrings';
import { painStrings } from './strings';

type RangeKey = '7d' | '30d' | '90d';
const RANGE_DAYS: Record<RangeKey, number> = { '7d': 7, '30d': 30, '90d': 90 };
const PAGE = 30;
const BANDS: Band[] = ['mild', 'moderate', 'severe'];

type Props = {
  onOpenEntry: (id: string) => void;
  onLog: () => void;
  /** Where to start: the by-place view can be opened straight from Patterns. */
  initialView?: 'diary' | 'areas';
  /** Change this to reload (the route bumps it when the screen comes back into view). */
  reloadKey?: number;
};

export function PainHistoryScreen({
  onOpenEntry,
  onLog,
  initialView = 'diary',
  reloadKey = 0,
}: Props) {
  const { painEntries } = useRepositories();
  const today = useToday();
  const [view, setView] = useState<'diary' | 'areas'>(initialView);
  const [range, setRange] = useState<RangeKey>('30d');
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [shown, setShown] = useState(PAGE);
  const [entries, setEntries] = useState<PainEntry[] | null>(null);
  const [failed, setFailed] = useState(false);

  const days = RANGE_DAYS[range];
  const load = useCallback(() => {
    // Twice the range: the second half is what the by-place view compares against.
    return painEntries
      .listBetween(addDays(today, -(days * 2 - 1)), today)
      .then((e) => {
        setEntries(e);
        setFailed(false);
      })
      .catch(() => setFailed(true));
  }, [painEntries, today, days]);

  // Reload when the range changes or the screen comes back into view (after edit or delete).
  useEffect(() => {
    void load();
  }, [load, reloadKey]);

  const from: DayString = addDays(today, -(days - 1));
  const inRange = useMemo(() => (entries ?? []).filter((e) => e.day >= from), [entries, from]);
  const choices = useMemo(() => filterChoices(inRange), [inRange]);
  const filtered = useMemo(() => filterEntries(inRange, filters), [inRange, filters]);
  const groups = useMemo(() => groupByDay(filtered), [filtered]);
  const strip = useMemo(() => weekStrip(entries ?? [], today), [entries, today]);
  const trends = useMemo(() => areaTrends(entries ?? [], today, days), [entries, today, days]);
  const totals = rangeTotals(filtered);

  // Show entries newest first, a page at a time, never cutting a day in half unevenly.
  const pages = useMemo(() => {
    const out: typeof groups = [];
    let n = 0;
    for (const g of groups) {
      if (n >= shown) break;
      const take = g.entries.slice(0, shown - n);
      out.push({ ...g, entries: take });
      n += take.length;
    }
    return { groups: out, more: totals.entries > shown };
  }, [groups, shown, totals.entries]);

  const patch = (p: Partial<Filters>) => {
    setFilters((f) => ({ ...f, ...p }));
    setShown(PAGE);
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text accessibilityRole="header" size="title" bold>
        {h.title}
      </Text>

      <Button title={h.logNew} onPress={onLog} />

      <Section title={h.week.heading}>
        <View style={styles.strip}>
          {strip.map((d) => (
            <StripCell key={d.day} {...d} />
          ))}
        </View>
        <Text size="small" tone="muted">
          {h.week.note}
        </Text>
      </Section>

      <SegmentedControl
        accessibilityLabel={h.views.label}
        value={view}
        onChange={setView}
        options={[
          { value: 'diary', label: h.views.diary },
          { value: 'areas', label: h.views.areas },
        ]}
      />
      <SegmentedControl
        accessibilityLabel={h.ranges.label}
        value={range}
        onChange={(r) => {
          setRange(r);
          setShown(PAGE);
        }}
        options={(['7d', '30d', '90d'] as const).map((r) => ({ value: r, label: h.ranges[r] }))}
      />

      {failed && (
        <Card>
          <Text accessibilityRole="alert">{h.loadError}</Text>
          <Button title={h.retry} variant="secondary" onPress={() => void load()} />
        </Card>
      )}

      {entries && view === 'diary' && (
        <>
          <Section title={h.filters.heading}>
            <FilterRow label={h.filters.place}>
              {choices.regions.map((r) => (
                <Chip
                  key={r}
                  label={regionLabel(r)}
                  selected={filters.region === r}
                  onToggle={(on) => patch({ region: on ? r : null })}
                />
              ))}
            </FilterRow>
            {choices.types.length > 0 && (
              <FilterRow label={h.filters.feel}>
                {choices.types.map((k) => (
                  <Chip
                    key={k}
                    label={painStrings.types[k]}
                    selected={filters.type === k}
                    onToggle={(on) => patch({ type: on ? k : null })}
                  />
                ))}
              </FilterRow>
            )}
            <FilterRow label={h.filters.strength}>
              {BANDS.map((b) => (
                <Chip
                  key={b}
                  label={h.filters.bands[b]}
                  selected={filters.band === b}
                  onToggle={(on) => patch({ band: on ? b : null })}
                />
              ))}
            </FilterRow>
            {hasFilters(filters) && (
              <Button
                variant="quiet"
                title={h.filters.clear}
                onPress={() => {
                  setFilters(NO_FILTERS);
                  setShown(PAGE);
                }}
              />
            )}
          </Section>

          <Text accessibilityLiveRegion="polite" tone="muted">
            {h.totals(totals.entries, totals.days)}
          </Text>
          {groups.length === 0 && <Text>{hasFilters(filters) ? h.emptyFiltered : h.empty}</Text>}
          {pages.groups.map((g) => (
            <View key={g.day} style={styles.group}>
              <Text accessibilityRole="header" size="large" bold>
                {h.dayHeading(formatDayLong(g.day), g.entries.length)}
              </Text>
              {g.entries.map((e) => (
                <EntryRow key={e.id} entry={e} onOpen={() => onOpenEntry(e.id)} />
              ))}
            </View>
          ))}
          {pages.more && (
            <Button
              variant="secondary"
              title={h.showOlder}
              onPress={() => setShown((n) => n + PAGE)}
            />
          )}
        </>
      )}

      {entries && view === 'areas' && (
        <>
          <Text tone="muted">{h.areas.intro}</Text>
          {trends.length === 0 && <Text>{h.areas.none}</Text>}
          {trends.map((t) => (
            <Card key={t.region}>
              <Text accessibilityRole="header" size="large" bold>
                {regionLabel(t.region)}
              </Text>
              <Text>{h.areas.summary(t.count, t.days, t.average, t.worst)}</Text>
              <Text tone="muted">{h.areas.direction[t.direction](t.before)}</Text>
              <Button
                variant="secondary"
                title={h.areas.see(regionLabel(t.region))}
                onPress={() => {
                  setFilters({ ...NO_FILTERS, region: t.region });
                  setView('diary');
                  setShown(PAGE);
                }}
              />
            </Card>
          ))}
          <Text size="small" tone="muted">
            {h.areas.note}
          </Text>
        </>
      )}
    </ScrollView>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" size="large" bold>
        {title}
      </Text>
      {children}
    </View>
  );
}

function FilterRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.filterRow}>
      <Text bold>{label}</Text>
      <View style={styles.wrap}>{children}</View>
    </View>
  );
}

/** One day in the week strip. The number carries the meaning; ring weight and fill repeat it. */
function StripCell({ day, count, worst }: { day: DayString; count: number; worst: number | null }) {
  const weekday = formatDayLong(day).slice(0, 3);
  const label = worst === null ? h.week.nothing(weekday) : h.week.some(weekday, worst, count);
  const band = worst === null ? null : bandOf(worst);
  return (
    <View accessible accessibilityLabel={label} style={styles.cell}>
      <Text size="caption" tone="muted">
        {weekday}
      </Text>
      <View
        style={[
          styles.circle,
          band === null && styles.circleNone,
          band === 'mild' && styles.circleMild,
          band === 'moderate' && styles.circleModerate,
          band === 'severe' && styles.circleSevere,
        ]}
      >
        <Text bold tone={band === 'severe' ? 'onTeal' : 'ink'}>
          {worst === null ? '–' : String(worst)}
        </Text>
      </View>
    </View>
  );
}

function EntryRow({ entry, onOpen }: { entry: PainEntry; onOpen: () => void }) {
  const where = entry.regions.map((r) => regionLabel(r.region)).join(', ');
  const label = painLabel(entry.strength);
  const types = entry.types.map((k: PainType) => painStrings.types[k]).join(', ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={h.row.open(formatClock(entry.occurredAt), where, entry.strength, label)}
      onPress={onOpen}
      style={styles.row}
    >
      <View style={[styles.badge, entry.strength >= 7 && styles.badgeSevere]}>
        <Text bold tone={entry.strength >= 7 ? 'onTeal' : 'ink'}>
          {entry.strength}
        </Text>
      </View>
      <View style={styles.rowText}>
        <Text bold>
          {formatClock(entry.occurredAt)} · {label}
        </Text>
        <Text>{where}</Text>
        {types !== '' && (
          <Text size="small" tone="muted">
            {types}
          </Text>
        )}
        {entry.note ? (
          <Text size="small" tone="muted" numberOfLines={2}>
            {entry.note}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const CELL = 44;
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.background },
  content: { padding: space.xxl, gap: space.lg },
  section: { gap: space.md },
  group: { gap: space.sm },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  filterRow: { gap: space.xs },
  strip: { flexDirection: 'row', justifyContent: 'space-between' },
  cell: { alignItems: 'center', gap: space.xs, flex: 1 },
  circle: {
    width: CELL,
    height: CELL,
    borderRadius: CELL / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  circleNone: { borderWidth: 2, borderStyle: 'dashed', borderColor: colors.controlBorder },
  circleMild: { borderWidth: 2, borderColor: colors.teal },
  circleModerate: { borderWidth: 4, borderColor: colors.amber },
  circleSevere: { backgroundColor: colors.severe },
  row: {
    flexDirection: 'row',
    gap: space.md,
    minHeight: MIN_TOUCH,
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  rowText: { flex: 1, gap: space.xs },
  badge: {
    width: MIN_TOUCH,
    height: MIN_TOUCH,
    borderRadius: radius.sm,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: colors.controlBorder,
  },
  badgeSevere: { backgroundColor: colors.severe, borderColor: colors.severe },
});
