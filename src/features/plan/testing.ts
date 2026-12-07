/** Test helpers for the plan engine. Synthetic data only. */
import type { CheckIn, PainEntry, PlanItem } from '@/db/models';
import { localStartOfDay } from '@/lib/dates';

import type { EngineInput } from './engine';

export const DAY = '2026-12-06';
export const NEXT = '2026-12-07';
export const D0 = localStartOfDay(DAY);
/** Epoch ms for a time on DAY. */
export const at = (h: number, m = 0) => D0 + (h * 60 + m) * 60_000;

let seq = 0;
export function item(o: Partial<PlanItem> & { title?: string } = {}): PlanItem {
  seq += 1;
  return {
    id: o.id ?? `i${seq}`,
    day: DAY,
    calendarEventId: null,
    title: o.title ?? `Item ${seq}`,
    startAt: null,
    endAt: null,
    costPoints: 1,
    kind: 'task',
    demand: 'attention',
    essential: false,
    status: 'kept',
    originDay: null,
    originStartAt: null,
    originEndAt: null,
    ...o,
  };
}

export const checkIn = (energy: CheckIn['energy'], extra: Partial<CheckIn> = {}): CheckIn => ({
  day: DAY,
  energy,
  body: 3,
  mind: 3,
  sleepHours: null,
  notes: null,
  ...extra,
});

export const pain = (dayStr: string, strength: number): PainEntry => ({
  id: `p-${dayStr}-${strength}`,
  occurredAt: localStartOfDay(dayStr) + 10 * 3_600_000,
  day: dayStr,
  strength,
  regions: [{ region: 'neck', strength: null }],
  types: [],
  triggers: [],
  durationKind: null,
  ongoing: false,
  mindState: null,
  note: null,
});

export function input(o: Partial<EngineInput> = {}): EngineInput {
  return {
    day: DAY,
    startOfDay: localStartOfDay,
    checkIn: checkIn(3),
    recentPain: [],
    items: [],
    backlog: [],
    ...o,
  };
}
