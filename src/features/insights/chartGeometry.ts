import type { Point } from './series';

export const CHART = {
  w: 320,
  h: 190,
  left: 30,
  right: 10,
  top: 12,
  bottom: 26,
  axisMax: 10,
} as const;
const MAX_LABELS = 8;

export type Pt = { x: number; y: number };

/** Runs of consecutive points with data; a gap (not logged) breaks the line. */
export function runs(points: readonly (Pt | null)[]): Pt[][] {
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

/**
 * Where everything goes in the pain-vs-energy chart. Shared by the screen and the PDF so they
 * always agree. Energy (1-5) is drawn at twice its value to fit the 0-10 axis.
 */
export function layoutChart(points: readonly Point[]) {
  const n = points.length;
  const plotW = CHART.w - CHART.left - CHART.right;
  const plotH = CHART.h - CHART.top - CHART.bottom;
  const x = (i: number) => CHART.left + (n <= 1 ? plotW / 2 : (i * plotW) / (n - 1));
  const y = (v: number) => CHART.top + plotH - (v / CHART.axisMax) * plotH;
  const pain = points.map((p, i) => (p.pain === null ? null : { x: x(i), y: y(p.pain) }));
  const energy = points.map((p, i) => (p.energy === null ? null : { x: x(i), y: y(p.energy * 2) }));
  const step = Math.ceil(n / MAX_LABELS);
  return {
    pain,
    energy,
    painRuns: runs(pain),
    energyRuns: runs(energy),
    gridY: [0, 5, 10].map((g) => ({ value: g, y: y(g) })),
    labels: points.flatMap((p, i) => (i % step === 0 ? [{ text: p.label, x: x(i) }] : [])),
    marker: n > 14 ? 3 : 4.5,
  };
}
