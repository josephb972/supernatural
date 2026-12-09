import type { PlannedItem } from '@/features/plan/engine';

export interface NextUp {
  /** The step to show, or null when there is nothing (left) to show. */
  item: PlannedItem | null;
  /** True when the day had steps and every one is marked done. */
  allDone: boolean;
  /** Steps not marked done, including the one shown. */
  remaining: number;
}

/**
 * Picks the step to show on Today. Items arrive in plan order (by start time, untimed last).
 * Prefers the first step that is not done and not already over; if every open step is earlier
 * than now it still shows the first open one. Nothing is ever called late or missed.
 */
export function nextUp(
  items: readonly PlannedItem[],
  done: ReadonlySet<string>,
  nowMs: number,
): NextUp {
  const open = items.filter((i) => !done.has(i.id));
  if (open.length === 0) return { item: null, allDone: items.length > 0, remaining: 0 };
  const ahead = open.find((i) => (i.endAt ?? i.startAt ?? Infinity) >= nowMs);
  return { item: ahead ?? open[0]!, allDone: false, remaining: open.length };
}
