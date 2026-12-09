import { localDay } from '@/lib/dates';

import {
  BODY_REGIONS,
  DURATION_KINDS,
  PAIN_TRIGGERS,
  PAIN_TYPES,
  type DayString,
  type DurationKind,
  type EpochMs,
  type PainEntry,
  type PainRegion,
  type PainTrigger,
  type PainType,
  type Scale5,
} from '../models';
import { ValidationError, type Db, type Services } from '../types';
import { assertEpoch, assertInt, assertOneOf, b2i, i2b } from '../validate';

/** What the UI provides. id and day are derived. */
export interface PainEntryInput {
  occurredAt: EpochMs;
  strength: number;
  regions: PainRegion[];
  types?: PainType[];
  triggers?: PainTrigger[];
  durationKind?: DurationKind | null;
  ongoing?: boolean;
  /** "It's gone": ends the pain episode of each region on this entry's day. */
  ended?: boolean;
  mindState?: Scale5 | null;
  note?: string | null;
}

interface Row {
  id: string;
  occurred_at: number;
  day: string;
  strength: number;
  duration_kind: string | null;
  ongoing: number;
  mind_state: number | null;
  note: string | null;
}

function validate(i: PainEntryInput): void {
  assertEpoch('occurredAt', i.occurredAt);
  assertInt('strength', i.strength, 0, 10);
  if (i.regions.length === 0) throw new ValidationError('Choose at least one place it hurts');
  const seen = new Set<string>();
  for (const r of i.regions) {
    assertOneOf('region', r.region, BODY_REGIONS);
    if (r.strength !== null) assertInt('region strength', r.strength, 0, 10);
    if (seen.has(r.region)) throw new ValidationError(`Region ${r.region} added twice`);
    seen.add(r.region);
  }
  for (const t of i.types ?? []) assertOneOf('type', t, PAIN_TYPES);
  for (const t of i.triggers ?? []) assertOneOf('trigger', t, PAIN_TRIGGERS);
  if (i.durationKind != null) assertOneOf('durationKind', i.durationKind, DURATION_KINDS);
  if (i.mindState != null) assertInt('mindState', i.mindState, 1, 5);
}

const uniq = <T>(xs: readonly T[] | undefined): T[] => [...new Set(xs ?? [])];

export function painEntryRepo(db: Db, s: Services) {
  async function hydrate(rows: Row[]): Promise<PainEntry[]> {
    if (rows.length === 0) return [];
    const ids = rows.map((r) => r.id);
    const marks = ids.map(() => '?').join(',');
    const [regions, types, triggers] = await Promise.all([
      db.all<{ entry_id: string; region: string; strength: number | null }>(
        `SELECT entry_id, region, strength FROM pain_entry_region WHERE entry_id IN (${marks}) ORDER BY region`,
        ids,
      ),
      db.all<{ entry_id: string; type: string }>(
        `SELECT entry_id, type FROM pain_entry_type WHERE entry_id IN (${marks}) ORDER BY type`,
        ids,
      ),
      db.all<{ entry_id: string; trigger: string }>(
        `SELECT entry_id, trigger FROM pain_entry_trigger WHERE entry_id IN (${marks}) ORDER BY trigger`,
        ids,
      ),
    ]);
    return rows.map((r) => ({
      id: r.id,
      occurredAt: r.occurred_at,
      day: r.day,
      strength: r.strength,
      regions: regions
        .filter((x) => x.entry_id === r.id)
        .map((x) => ({ region: x.region as PainRegion['region'], strength: x.strength })),
      types: types.filter((x) => x.entry_id === r.id).map((x) => x.type as PainType),
      triggers: triggers.filter((x) => x.entry_id === r.id).map((x) => x.trigger as PainTrigger),
      durationKind: r.duration_kind as DurationKind | null,
      ongoing: i2b(r.ongoing),
      mindState: r.mind_state as Scale5 | null,
      note: r.note,
    }));
  }

  /**
   * The episode this pain belongs to: the open one for that place (starting earlier if the entry
   * is back-dated), or a new one. "It's gone" ends it on this entry's day.
   */
  async function episodeFor(
    region: string,
    day: DayString,
    ended: boolean,
    keep?: string | null,
  ): Promise<string> {
    const t = s.now();
    if (keep) {
      if (ended) {
        await db.run(
          'UPDATE pain_episode SET ended_day = MAX(started_day, ?), updated_at = ? WHERE id = ?',
          [day, t, keep],
        );
      }
      return keep;
    }
    const open = await db.get<{ id: string; started_day: string }>(
      'SELECT id, started_day FROM pain_episode WHERE region = ? AND ended_day IS NULL ORDER BY started_day LIMIT 1',
      [region],
    );
    let id: string;
    if (open) {
      id = open.id;
      if (day < open.started_day) {
        await db.run('UPDATE pain_episode SET started_day = ?, updated_at = ? WHERE id = ?', [
          day,
          t,
          id,
        ]);
      }
    } else {
      id = s.newId();
      await db.run(
        'INSERT INTO pain_episode (id, region, started_day, ended_day, created_at, updated_at) VALUES (?, ?, ?, NULL, ?, ?)',
        [id, region, day, t, t],
      );
    }
    if (ended) {
      await db.run(
        'UPDATE pain_episode SET ended_day = MAX(started_day, ?), updated_at = ? WHERE id = ?',
        [day, t, id],
      );
    }
    return id;
  }

  /** Episodes left with no entries (an entry was deleted or moved away) are removed. */
  async function dropEmptyEpisodes(): Promise<void> {
    await db.run(
      'DELETE FROM pain_episode WHERE id NOT IN (SELECT episode_id FROM pain_entry_region WHERE episode_id IS NOT NULL)',
    );
  }

  async function writeChildren(id: string, i: PainEntryInput): Promise<void> {
    // Editing keeps each place in the episode it already belonged to.
    const before = new Map(
      (
        await db.all<{ region: string; episode_id: string | null }>(
          'SELECT region, episode_id FROM pain_entry_region WHERE entry_id = ?',
          [id],
        )
      ).map((x) => [x.region, x.episode_id]),
    );
    await db.run('DELETE FROM pain_entry_region WHERE entry_id = ?', [id]);
    await db.run('DELETE FROM pain_entry_type WHERE entry_id = ?', [id]);
    await db.run('DELETE FROM pain_entry_trigger WHERE entry_id = ?', [id]);
    const day = localDay(i.occurredAt);
    for (const r of i.regions) {
      const episodeId = await episodeFor(r.region, day, i.ended ?? false, before.get(r.region));
      await db.run(
        'INSERT INTO pain_entry_region (entry_id, region, strength, episode_id) VALUES (?, ?, ?, ?)',
        [id, r.region, r.strength, episodeId],
      );
    }
    for (const t of uniq(i.types)) {
      await db.run('INSERT INTO pain_entry_type (entry_id, type) VALUES (?, ?)', [id, t]);
    }
    for (const t of uniq(i.triggers)) {
      await db.run('INSERT INTO pain_entry_trigger (entry_id, trigger) VALUES (?, ?)', [id, t]);
    }
  }

  const params = (i: PainEntryInput): (string | number | null)[] => [
    i.occurredAt,
    localDay(i.occurredAt),
    i.strength,
    i.durationKind ?? null,
    b2i(i.ended ? false : (i.ongoing ?? true)),
    i.mindState ?? null,
    i.note ?? null,
  ];

  const repo = {
    async create(input: PainEntryInput): Promise<PainEntry> {
      validate(input);
      const id = s.newId();
      const t = s.now();
      await db.transaction(async () => {
        await db.run(
          `INSERT INTO pain_entry (id, occurred_at, day, strength, duration_kind, ongoing, mind_state, note, created_at, updated_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [id, ...params(input), t, t],
        );
        await writeChildren(id, input);
      });
      return (await repo.get(id))!;
    },

    async update(id: string, input: PainEntryInput): Promise<PainEntry> {
      validate(input);
      if (!(await db.get('SELECT id FROM pain_entry WHERE id = ?', [id]))) {
        throw new ValidationError('That entry no longer exists');
      }
      await db.transaction(async () => {
        await db.run(
          `UPDATE pain_entry SET occurred_at = ?, day = ?, strength = ?, duration_kind = ?, ongoing = ?,
             mind_state = ?, note = ?, updated_at = ? WHERE id = ?`,
          [...params(input), s.now(), id],
        );
        await writeChildren(id, input);
        await dropEmptyEpisodes();
      });
      return (await repo.get(id))!;
    },

    async delete(id: string): Promise<void> {
      await db.transaction(async () => {
        await db.run('DELETE FROM pain_entry WHERE id = ?', [id]);
        await dropEmptyEpisodes();
      });
    },

    async get(id: string): Promise<PainEntry | null> {
      const r = await db.get<Row>('SELECT * FROM pain_entry WHERE id = ?', [id]);
      return r ? (await hydrate([r]))[0]! : null;
    },

    async listByDay(day: DayString): Promise<PainEntry[]> {
      const rows = await db.all<Row>(
        'SELECT * FROM pain_entry WHERE day = ? ORDER BY occurred_at',
        [day],
      );
      return hydrate(rows);
    },

    /** Inclusive range of local days, oldest first. */
    async listBetween(from: DayString, to: DayString): Promise<PainEntry[]> {
      const rows = await db.all<Row>(
        'SELECT * FROM pain_entry WHERE day BETWEEN ? AND ? ORDER BY occurred_at',
        [from, to],
      );
      return hydrate(rows);
    },

    /** Most recent entry, used for "Same as last time". */
    async latest(): Promise<PainEntry | null> {
      const r = await db.get<Row>('SELECT * FROM pain_entry ORDER BY occurred_at DESC LIMIT 1');
      return r ? (await hydrate([r]))[0]! : null;
    },
  };
  return repo;
}
