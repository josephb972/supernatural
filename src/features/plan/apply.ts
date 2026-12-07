import type { Repositories } from '@/db';
import type { DayString, PlanItem } from '@/db/models';

import type { EngineResult, PlannedItem } from './engine';

/**
 * Writes the engine's decisions to the plan items: moved and shortened items are placed (which
 * remembers where they came from), anything that is back to normal is undone. Nothing is deleted,
 * there is no delete. Safe to run again: it only touches items whose stored state differs.
 * Bonus items and rest blocks are shown but not stored.
 */
export async function applyResult(
  repos: Repositories,
  day: DayString,
  result: EngineResult,
  stored: readonly PlanItem[],
): Promise<void> {
  const byId = new Map(stored.map((i) => [i.id, i]));
  const { planItems } = repos;

  const place = (p: PlannedItem, status: 'moved' | 'shortened') =>
    planItems.place(p.id, { day: p.day, startAt: p.startAt, endAt: p.endAt }, status);

  for (const p of result.moved) {
    const cur = byId.get(p.id);
    if (!cur) continue;
    if (cur.status === 'moved' && cur.day === p.day && cur.startAt === p.startAt) continue;
    await place(p, 'moved');
  }

  for (const p of result.items) {
    const cur = byId.get(p.id);
    if (!cur || p.synthetic) continue;
    if (p.status === 'shortened') {
      if (cur.status === 'shortened' && cur.day === day && cur.endAt === p.endAt) continue;
      await place(p, 'shortened');
    } else if (cur.originDay === day && (cur.day !== day || cur.status === 'shortened')) {
      await planItems.undo(p.id);
    }
  }
}
