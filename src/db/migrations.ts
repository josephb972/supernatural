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

/** Forward-only. Never edit a released migration; add a new one. */
export const MIGRATIONS: readonly Migration[] = [
  { version: 1, name: 'initial', sql: MIGRATION_0001 },
  { version: 2, name: 'medication_log', sql: MIGRATION_0002 },
  { version: 3, name: 'plan_item_demand', sql: MIGRATION_0003 },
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
