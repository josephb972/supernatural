import type { PlannedItem } from './engine';

/**
 * Where the "Now" marker sits in the day's list: the number of leading steps that are already
 * over. Steps with no time never count as over. The marker is only a place on the rail; nothing
 * is called late and no step changes because it is behind the marker.
 */
export function nowPosition(items: readonly PlannedItem[], nowMs: number): number {
  let n = 0;
  for (const i of items) {
    const end = i.endAt ?? i.startAt;
    if (end === null || end >= nowMs) break;
    n++;
  }
  return n;
}
