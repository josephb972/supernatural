import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Circle, Line, Polyline, Rect, Text as SvgText } from 'react-native-svg';

import { Button, fontFamily, space, Text, useTheme } from '@/ui';

import { CHART, layoutChart } from './chartGeometry';
import { describeSeries, type Point, type Range } from './series';
import { insightStrings as t } from './strings';

const fmtDay = (d: string) => d.slice(5).replace('-', '/');

type Props = { points: readonly Point[]; range: Range };

/**
 * Pain: solid line with round markers. Energy: dashed line with square markers.
 * The two are different in shape, not just colour. Energy (1 to 5) is drawn at twice its value
 * so both fit the same 0 to 10 scale.
 */
export function PainEnergyChart({ points, range }: Props) {
  const { colors } = useTheme();
  const [showNumbers, setShowNumbers] = useState(false);
  const L = layoutChart(points);
  const { w: W, h: H, left: LEFT, right: RIGHT } = CHART;
  const marker = L.marker;
  const summary = describeSeries(points, range);

  return (
    <View style={styles.wrap}>
      <View accessible accessibilityRole="image" accessibilityLabel={`${t.chartTitle}. ${summary}`}>
        <Svg width="100%" height={H} viewBox={`0 0 ${W} ${H}`}>
          {L.gridY.map((g) => (
            <Line
              key={g.value}
              x1={LEFT}
              x2={W - RIGHT}
              y1={g.y}
              y2={g.y}
              stroke={colors.border}
              strokeWidth={1}
            />
          ))}
          {L.gridY.map((g) => (
            <SvgText
              key={`l${g.value}`}
              x={LEFT - 6}
              y={g.y + 4}
              fontSize={11}
              fill={colors.muted}
              textAnchor="end"
              fontFamily={fontFamily.regular}
            >
              {String(g.value)}
            </SvgText>
          ))}
          {L.labels.map((l, i) => (
            <SvgText
              key={`x${i}`}
              x={l.x}
              y={H - 8}
              fontSize={11}
              fill={colors.muted}
              textAnchor="middle"
              fontFamily={fontFamily.regular}
            >
              {l.text}
            </SvgText>
          ))}
          {L.energyRuns.map((r, i) => (
            <Polyline
              key={`e${i}`}
              points={r.map((p) => `${p.x},${p.y}`).join(' ')}
              fill="none"
              stroke={colors.movedDeep}
              strokeWidth={2.5}
              strokeDasharray="7 5"
            />
          ))}
          {L.painRuns.map((r, i) => (
            <Polyline
              key={`p${i}`}
              points={r.map((p) => `${p.x},${p.y}`).join(' ')}
              fill="none"
              stroke={colors.teal}
              strokeWidth={2.5}
            />
          ))}
          {L.energy.map((p, i) =>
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
          {L.pain.map((p, i) =>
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
