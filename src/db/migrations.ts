import type { Db } from './types';

export interface Migration {
  version: number;
  name: string;
  sql: string;
}

const MIGRATION_0001 = `
CREATE TABLE profile (
  id            INTEGER PRIMARY KEY CHECK (id = 1),
  full_name     TEXT NOT NULL DEFAULT '',
  date_of_birth TEXT,
  country_code  TEXT,
  updated_at    INTEGER NOT NULL
);

CREATE TABLE check_in (
  day         TEXT PRIMARY KEY,
  energy      INTEGER NOT NULL CHECK (energy BETWEEN 1 AND 5),
  body        INTEGER NOT NULL CHECK (body BETWEEN 1 AND 5),
  mind        INTEGER NOT NULL CHECK (mind BETWEEN 1 AND 5),
  sleep_hours REAL CHECK (sleep_hours IS NULL OR (sleep_hours >= 0 AND sleep_hours <= 24)),
  notes       TEXT,
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL
);

CREATE TABLE pain_entry (
  id            TEXT PRIMARY KEY,
  occurred_at   INTEGER NOT NULL,
  day           TEXT NOT NULL,
  strength      INTEGER NOT NULL CHECK (strength BETWEEN 0 AND 10),
  duration_kind TEXT,
  ongoing       INTEGER NOT NULL DEFAULT 0 CHECK (ongoing IN (0, 1)),
  mind_state    INTEGER CHECK (mind_state IS NULL OR mind_state BETWEEN 1 AND 5),
  note          TEXT,
  created_at    INTEGER NOT NULL,
  updated_at    INTEGER NOT NULL
);
CREATE INDEX pain_entry_day ON pain_entry (day);
CREATE INDEX pain_entry_occurred_at ON pain_entry (occurred_at);

CREATE TABLE pain_entry_region (
  entry_id TEXT NOT NULL REFERENCES pain_entry (id) ON DELETE CASCADE,
  region   TEXT NOT NULL,
  strength INTEGER CHECK (strength IS NULL OR strength BETWEEN 0 AND 10),
  PRIMARY KEY (entry_id, region)
);
CREATE INDEX pain_entry_region_region ON pain_entry_region (region);

CREATE TABLE pain_entry_type (
  entry_id TEXT NOT NULL REFERENCES pain_entry (id) ON DELETE CASCADE,
  type     TEXT NOT NULL,
  PRIMARY KEY (entry_id, type)
);

CREATE TABLE pain_entry_trigger (
  entry_id TEXT NOT NULL REFERENCES pain_entry (id) ON DELETE CASCADE,
  trigger  TEXT NOT NULL,
  PRIMARY KEY (entry_id, trigger)
);

CREATE TABLE day_plan (
  day        TEXT PRIMARY KEY,
  mode       TEXT NOT NULL CHECK (mode IN ('rest','gentle','steady','good','full')),
  budget     INTEGER NOT NULL CHECK (budget >= 0),
  reasoning  TEXT NOT NULL DEFAULT '',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE plan_item (
  id                TEXT PRIMARY KEY,
  day               TEXT,
  calendar_event_id TEXT,
  title             TEXT NOT NULL,
  start_at          INTEGER,
  end_at            INTEGER,
  cost_points       INTEGER NOT NULL DEFAULT 0 CHECK (cost_points >= 0),
  kind              TEXT NOT NULL CHECK (kind IN ('event','task','rest','meal','medication')),
  essential         INTEGER NOT NULL DEFAULT 0 CHECK (essential IN (0, 1)),
  status            TEXT NOT NULL DEFAULT 'kept'
                    CHECK (status IN ('kept','shortened','moved','optional','bonus')),
  origin_day        TEXT,
  origin_start_at   INTEGER,
  origin_end_at     INTEGER,
  created_at        INTEGER NOT NULL,
  updated_at        INTEGER NOT NULL,
  CHECK (end_at IS NULL OR start_at IS NULL OR end_at >= start_at)
);
CREATE INDEX plan_item_day ON plan_item (day);
CREATE INDEX plan_item_calendar_event ON plan_item (calendar_event_id);

CREATE TABLE condition (
  id         TEXT PRIMARY KEY,
  name       TEXT NOT NULL,
  kind       TEXT NOT NULL CHECK (kind IN ('physical','mental')),
  since_year INTEGER,
  note       TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE medication (
  id            TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  dose          TEXT,
  schedule_note TEXT,
  prescriber    TEXT,
  active        INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0, 1)),
  created_at    INTEGER NOT NULL,
  updated_at    INTEGER NOT NULL
);

CREATE TABLE allergy (
  id         TEXT PRIMARY KEY,
  substance  TEXT NOT NULL,
  reaction   TEXT,
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);

CREATE TABLE clinician (
  id             TEXT PRIMARY KEY,
  name           TEXT NOT NULL,
  speciality     TEXT,
  practice       TEXT,
  phone          TEXT,
  next_visit_day TEXT,
  created_at     INTEGER NOT NULL,
  updated_at     INTEGER NOT NULL
);

CREATE TABLE emergency_contact (
  id           TEXT PRIMARY KEY,
  name         TEXT NOT NULL,
  relationship TEXT,
  phone        TEXT NOT NULL,
  sort_order   INTEGER NOT NULL DEFAULT 0,
  created_at   INTEGER NOT NULL,
  updated_at   INTEGER NOT NULL
);

CREATE TABLE setting (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
`;

/** Medication log: only what she chose to record. There is deliberately no "missed" state. */
const MIGRATION_0002 = `
CREATE TABLE medication_log (
  id             TEXT PRIMARY KEY,
  medication_id  TEXT NOT NULL REFERENCES medication (id) ON DELETE CASCADE,
  day            TEXT NOT NULL,
  scheduled_time TEXT,
  status         TEXT NOT NULL CHECK (status IN ('taken','skipped')),
  logged_at      INTEGER NOT NULL
);
CREATE INDEX medication_log_day ON medication_log (day);
`;

/** What kind of effort a plan item asks for (physical, attention, emotional, rest). */
const MIGRATION_0003 = `
ALTER TABLE plan_item ADD COLUMN demand TEXT NOT NULL DEFAULT 'physical'
  CHECK (demand IN ('physical','attention','emotional','rest'));
UPDATE plan_item SET demand = 'rest' WHERE kind = 'rest';
UPDATE plan_item SET demand = 'attention' WHERE kind IN ('event','task');
`;

/**
 * Pain episodes: a pain in one place runs from the day it starts until she says it is gone.
 * Each pain_entry_region row links to its episode. Existing entries become one-day episodes
 * per place and day (open when the latest entry for that place was marked still happening).
 */
export const BACKFILL_EPISODES_SQL = `
INSERT OR IGNORE INTO pain_episode (id, region, started_day, ended_day, created_at, updated_at)
SELECT 'ep_' || r.region || '_' || e.day, r.region, e.day, e.day, MIN(e.created_at), MAX(e.updated_at)
FROM pain_entry_region r JOIN pain_entry e ON e.id = r.entry_id
WHERE r.episode_id IS NULL
GROUP BY r.region, e.day;

UPDATE pain_entry_region SET episode_id = (
  SELECT 'ep_' || pain_entry_region.region || '_' || e.day FROM pain_entry e
  WHERE e.id = pain_entry_region.entry_id
) WHERE episode_id IS NULL;

UPDATE pain_episode SET ended_day = NULL WHERE id IN (
  SELECT 'ep_' || r.region || '_' || e.day
  FROM pain_entry_region r JOIN pain_entry e ON e.id = r.entry_id
  WHERE e.ongoing = 1 AND e.day = (
    SELECT MAX(e2.day) FROM pain_entry e2 JOIN pain_entry_region r2 ON r2.entry_id = e2.id
    WHERE r2.region = r.region
  )
);
`;

const MIGRATION_0004 = `
CREATE TABLE pain_episode (
  id          TEXT PRIMARY KEY,
  region      TEXT NOT NULL,
  started_day TEXT NOT NULL,
  ended_day   TEXT,
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL
);
CREATE INDEX pain_episode_region ON pain_episode (region);
CREATE INDEX pain_episode_open ON pain_episode (ended_day);
ALTER TABLE pain_entry_region ADD COLUMN episode_id TEXT REFERENCES pain_episode (id) ON DELETE SET NULL;
${BACKFILL_EPISODES_SQL}
`;

/** Forward-only. Never edit a released migration; add a new one. */
export const MIGRATIONS: readonly Migration[] = [
  { version: 1, name: 'initial', sql: MIGRATION_0001 },
  { version: 2, name: 'medication_log', sql: MIGRATION_0002 },
  { version: 3, name: 'plan_item_demand', sql: MIGRATION_0003 },
  { version: 4, name: 'pain_episodes', sql: MIGRATION_0004 },
];

export const LATEST_VERSION = MIGRATIONS[MIGRATIONS.length - 1]!.version;

export async function currentVersion(db: Db): Promise<number> {
  const row = await db.get<{ user_version: number }>('PRAGMA user_version');
  return row?.user_version ?? 0;
}

/**
 * Brings the database up to date. Each migration runs in its own transaction and bumps
 * user_version last, so a failed migration leaves the previous version intact.
 */
export async function migrate(
  db: Db,
  migrations: readonly Migration[] = MIGRATIONS,
): Promise<number> {
  const latest = migrations[migrations.length - 1]?.version ?? 0;
  const from = await currentVersion(db);
  if (from > latest) {
    throw new Error(
      `Database version ${from} is newer than this app supports (${latest}). Update Lumen to open it.`,
    );
  }
  await db.exec('PRAGMA foreign_keys = ON');
  for (const m of migrations) {
    if (m.version <= from) continue;
    await db.transaction(async () => {
      await db.exec(m.sql);
      await db.exec(`PRAGMA user_version = ${m.version}`);
    });
  }
  return latest;
}
