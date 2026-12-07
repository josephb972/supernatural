import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';

import { Button, colors, fontFamily, space, Text } from '@/ui';

import { describeSeries, type Point, type Range } from './series';
import { insightStrings as t } from './strings';

const W = 320;
const H = 190;
const LEFT = 30;
const RIGHT = 10;
const TOP = 12;
const BOTTOM = 26;
const MAX_LABELS = 8;
const AXIS_MAX = 10;

type Pt = { x: number; y: number };

/** Runs of consecutive points with data; a gap (not logged) breaks the line. */
function runs(points: readonly (Pt | null)[]): Pt[][] {
  const out: Pt[][] = [];
  let cur: Pt[] = [];
  for (const p of points) {
    if (p) cur.push(p);
    else if (cur.length) {
      out.push(cur);
      cur = [];
    }
  }
  if (cur.length) out.push(cur);
  return out;
}

const fmtDay = (d: string) => d.slice(5).replace('-', '/');

type Props = { points: readonly Point[]; range: Range };

/**
 * Pain: solid line with round markers. Energy: dashed line with square markers.
 * The two are different in shape, not just colour. Energy (1 to 5) is drawn at twice its value
 * so both fit the same 0 to 10 scale.
 */
export function PainEnergyChart({ points, range }: Props) {
  const [showNumbers, setShowNumbers] = useState(false);
  const n = points.length;
  const plotW = W - LEFT - RIGHT;
  const plotH = H - TOP - BOTTOM;
  const x = (i: number) => LEFT + (n <= 1 ? plotW / 2 : (i * plotW) / (n - 1));
  const y = (v: number) => TOP + plotH - (v / AXIS_MAX) * plotH;
  const painPts = points.map((p, i) => (p.pain === null ? null : { x: x(i), y: y(p.pain) }));
  const energyPts = points.map((p, i) =>
    p.energy === null ? null : { x: x(i), y: y(p.energy * 2) },
  );
  const step = Math.ceil(n / MAX_LABELS);
  const marker = n > 14 ? 3 : 4.5;
  const summary = describeSeries(points, range);

  return (
    <View style={styles.wrap}>
      <View accessible accessibilityRole="image" accessibilityLabel={`${t.chartTitle}. ${summary}`}>
        <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
          {[0, 5, 10].map((g) => (
            <Line
              key={g}
              x1={LEFT}
              x2={W - RIGHT}
              y1={y(g)}
              y2={y(g)}
              stroke={colors.border}
              strokeWidth={1}
            />
          ))}
          {[0, 5, 10].map((g) => (
            <SvgText
              key={`l${g}`}
              x={LEFT - 6}
              y={y(g) + 4}
              fontSize={11}
              fill={colors.muted}
              textAnchor="end"
              fontFamily={fontFamily.regular}
            >
              {String(g)}
            </SvgText>
          ))}
          {points.map((p, i) =>
            i % step === 0 ? (
              <SvgText
                key={p.day}
                x={x(i)}
                y={H - 8}
                fontSize={11}
                fill={colors.muted}
                textAnchor="middle"
                fontFamily={fontFamily.regular}
              >
                {p.label}
              </SvgText>
            ) : null,
          )}
          {runs(energyPts).map((r, i) => (
            <Polyline
              key={`e${i}`}
              points={r.map((p) => `${p.x},${p.y}`).join(' ')}
              fill="none"
              stroke={colors.movedDeep}
              strokeWidth={2.5}
              strokeDasharray="7 5"
            />
          ))}
          {runs(painPts).map((r, i) => (
            <Polyline
              key={`p${i}`}
              points={r.map((p) => `${p.x},${p.y}`).join(' ')}
              fill="none"
              stroke={colors.teal}
              strokeWidth={2.5}
            />
          ))}
          {energyPts.map((p, i) =>
            p ? (
              <Rect
                key={`es${i}`}
                x={p.x - marker}
                y={p.y - marker}
                width={marker * 2}
                height={marker * 2}
                fill={colors.surface}
                stroke={colors.movedDeep}
                strokeWidth={2}
              />
            ) : null,
          )}
          {painPts.map((p, i) =>
            p ? <Circle key={`pc${i}`} cx={p.x} cy={p.y} r={marker} fill={colors.teal} /> : null,
          )}
        </Svg>
      </View>

      <View
        style={styles.legend}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      >
        <View style={styles.legendItem}>
          <Svg width={34} height={14}>
            <Line x1={2} x2={32} y1={7} y2={7} stroke={colors.teal} strokeWidth={2.5} />
            <Circle cx={17} cy={7} r={4.5} fill={colors.teal} />
          </Svg>
          <Text size="small">{t.legendPain}</Text>
        </View>
        <View style={styles.legendItem}>
          <Svg width={34} height={14}>
            <Line
              x1={2}
              x2={32}
              y1={7}
              y2={7}
              stroke={colors.movedDeep}
              strokeWidth={2.5}
              strokeDasharray="6 4"
            />
            <Rect
              x={12.5}
              y={2.5}
              width={9}
              height={9}
              fill={colors.surface}
              stroke={colors.movedDeep}
              strokeWidth={2}
            />
          </Svg>
          <Text size="small">{t.legendEnergy}</Text>
        </View>
      </View>
      <Text size="caption" tone="muted">
        {t.gapNote}
      </Text>

      <Button
        variant="quiet"
        title={showNumbers ? t.hideNumbers : t.showNumbers}
        onPress={() => setShowNumbers((v) => !v)}
      />
      {showNumbers && (
        <View style={styles.table}>
          {points
            .filter((p) => p.pain !== null || p.energy !== null)
            .map((p) => (
              <Text key={p.day} size="small">
                {`${fmtDay(p.day)}: pain ${p.pain ?? 'not logged'}, energy ${p.energy ?? 'not logged'}`}
              </Text>
            ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.sm },
  legend: { flexDirection: 'row', gap: space.xl, flexWrap: 'wrap' },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  table: { gap: space.xs },
});
