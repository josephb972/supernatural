import type { Point, Range } from './series';

const unitFor = (range: Range) => (range === '90d' ? 'weeks' : 'days');

/**
 * One observational sentence that leads a chart card. It states what was logged, never why
 * and never whether it is good or bad. Pure and deterministic.
 */
export function painEnergyHeadline(points: readonly Point[], range: Range): string {
  const pain = points.flatMap((p) => (p.pain === null ? [] : [p.pain]));
  const energy = points.flatMap((p) => (p.energy === null ? [] : [p.energy]));
  const unit = unitFor(range);
  if (pain.length === 0 && energy.length === 0) return 'Nothing logged in this time yet.';
  const parts: string[] = [];
  if (pain.length)
    parts.push(`pain logged on ${pain.length} ${unit}, highest ${Math.max(...pain)} of 10`);
  if (energy.length) {
    const avg = energy.reduce((a, b) => a + b, 0) / energy.length;
    parts.push(`energy averaging ${(Math.round(avg * 10) / 10).toString()} of 5`);
  }
  return `We noticed ${parts.join(', and ')}.`;
}

/** Same idea for the mood strip. */
export function moodHeadline(points: readonly Point[], range: Range): string {
  const mind = points.flatMap((p) => (p.mind === null ? [] : [p.mind]));
  if (mind.length === 0) return 'No mood logged in this time, and that is okay.';
  return `We noticed mood logged on ${mind.length} ${unitFor(range)}, between ${Math.min(...mind)} and ${Math.max(...mind)} out of 5.`;
}
