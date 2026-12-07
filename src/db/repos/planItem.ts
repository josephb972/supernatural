import {
  PLAN_DEMANDS,
  PLAN_ITEM_KINDS,
  PLAN_ITEM_STATUSES,
  type DayString,
  type EpochMs,
  type PlanDemand,
  type PlanItem,
  type PlanItemKind,
  type PlanItemStatus,
} from '../models';
import { ValidationError, type Db, type Services } from '../types';
import { assertDay, assertEpoch, assertInt, assertOneOf, assertText, b2i, i2b } from '../validate';

interface Row {
  id: string;
  day: string | null;
  calendar_event_id: string | null;
  title: string;
  start_at: number | null;
  end_at: number | null;
  cost_points: number;
  kind: string;
  demand: string;
  essential: number;
  status: string;
  origin_day: string | null;
  origin_start_at: number | null;
  origin_end_at: number | null;
}

const toModel = (r: Row): PlanItem => ({
  id: r.id,
  day: r.day,
  calendarEventId: r.calendar_event_id,
  title: r.title,
  startAt: r.start_at,
  endAt: r.end_at,
  costPoints: r.cost_points,
  kind: r.kind as PlanItemKind,
  demand: r.demand as PlanDemand,
  essential: i2b(r.essential),
  status: r.status as PlanItemStatus,
  originDay: r.origin_day,
  originStartAt: r.origin_start_at,
  originEndAt: r.origin_end_at,
});

export type NewPlanItem = Pick<PlanItem, 'title' | 'kind'> &
  Partial<
    Pick<
      PlanItem,
      | 'day'
      | 'calendarEventId'
      | 'startAt'
      | 'endAt'
      | 'costPoints'
      | 'essential'
      | 'status'
      | 'demand'
    >
  >;

/** Default effort type when none is chosen: rest blocks are rest, events and tasks ask for attention. */
export function defaultDemand(kind: PlanItemKind): PlanDemand {
  if (kind === 'rest') return 'rest';
  return kind === 'event' || kind === 'task' ? 'attention' : 'physical';
}

export interface Placement {
  day: DayString | null;
  startAt: EpochMs | null;
  endAt: EpochMs | null;
}

/**
 * Plan items are moved, never deleted: there is deliberately no delete method here.
 * A change of day/time records where the item came from so it can be shown and undone.
 */
export function planItemRepo(db: Db, s: Services) {
  const repo = {
    async create(i: NewPlanItem): Promise<PlanItem> {
      assertText('title', i.title);
      assertOneOf('kind', i.kind, PLAN_ITEM_KINDS);
      const status = i.status ?? 'kept';
      assertOneOf('status', status, PLAN_ITEM_STATUSES);
      const demand = i.demand ?? defaultDemand(i.kind);
      assertOneOf('demand', demand, PLAN_DEMANDS);
      const cost = i.costPoints ?? 0;
      assertInt('costPoints', cost, 0, 100);
      if (i.day != null) assertDay('day', i.day);
      if (i.startAt != null) assertEpoch('startAt', i.startAt);
      if (i.endAt != null) assertEpoch('endAt', i.endAt);
      if (i.startAt != null && i.endAt != null && i.endAt < i.startAt) {
        throw new ValidationError('An item cannot end before it starts');
      }
      const id = s.newId();
      const t = s.now();
      await db.run(
        `INSERT INTO plan_item (id, day, calendar_event_id, title, start_at, end_at, cost_points, kind, demand, essential, status, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          id,
          i.day ?? null,
          i.calendarEventId ?? null,
          i.title,
          i.startAt ?? null,
          i.endAt ?? null,
          cost,
          i.kind,
          demand,
          b2i(i.essential ?? false),
          status,
          t,
          t,
        ],
      );
      return (await repo.get(id))!;
    },

    async get(id: string): Promise<PlanItem | null> {
      const r = await db.get<Row>('SELECT * FROM plan_item WHERE id = ?', [id]);
      return r ? toModel(r) : null;
    },

    async listByDay(day: DayString): Promise<PlanItem[]> {
      const rows = await db.all<Row>(
        'SELECT * FROM plan_item WHERE day = ? ORDER BY start_at IS NULL, start_at, created_at',
        [day],
      );
      return rows.map(toModel);
    },

    /** Tasks not yet placed on a day. */
    async listBacklog(): Promise<PlanItem[]> {
      const rows = await db.all<Row>(
        'SELECT * FROM plan_item WHERE day IS NULL ORDER BY created_at',
      );
      return rows.map(toModel);
    },

    /** Items whose original slot was this day (what was moved away from it). */
    async listMovedFrom(day: DayString): Promise<PlanItem[]> {
      const rows = await db.all<Row>(
        `SELECT * FROM plan_item WHERE origin_day = ? AND (day IS NOT origin_day) ORDER BY created_at`,
        [day],
      );
      return rows.map(toModel);
    },

    /** Moves or shortens an item, remembering its first original slot. */
    async place(id: string, to: Placement, status: PlanItemStatus): Promise<PlanItem> {
      assertOneOf('status', status, PLAN_ITEM_STATUSES);
      if (to.day != null) assertDay('day', to.day);
      if (to.startAt != null && to.endAt != null && to.endAt < to.startAt) {
        throw new ValidationError('An item cannot end before it starts');
      }
      const cur = await repo.get(id);
      if (!cur) throw new ValidationError('That item no longer exists');
      const hadOrigin =
        cur.originDay !== null || cur.originStartAt !== null || cur.originEndAt !== null;
      const origin = hadOrigin
        ? { day: cur.originDay, start: cur.originStartAt, end: cur.originEndAt }
        : { day: cur.day, start: cur.startAt, end: cur.endAt };
      await db.run(
        `UPDATE plan_item SET day = ?, start_at = ?, end_at = ?, status = ?,
           origin_day = ?, origin_start_at = ?, origin_end_at = ?, updated_at = ? WHERE id = ?`,
        [to.day, to.startAt, to.endAt, status, origin.day, origin.start, origin.end, s.now(), id],
      );
      return (await repo.get(id))!;
    },

    /** Puts a moved or shortened item back where it started. */
    async undo(id: string): Promise<PlanItem> {
      const cur = await repo.get(id);
      if (!cur) throw new ValidationError('That item no longer exists');
      if (cur.originDay === null && cur.originStartAt === null && cur.originEndAt === null) {
        return cur;
      }
      await db.run(
        `UPDATE plan_item SET day = ?, start_at = ?, end_at = ?, status = 'kept',
           origin_day = NULL, origin_start_at = NULL, origin_end_at = NULL, updated_at = ? WHERE id = ?`,
        [cur.originDay, cur.originStartAt, cur.originEndAt, s.now(), id],
      );
      return (await repo.get(id))!;
    },
  };
  return repo;
}
