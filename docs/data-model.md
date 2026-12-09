# Data model (Prompt 2.1)

Status: **approved (all 8 decisions) and implemented in Prompt 2.2** (`src/db`).

Implementation notes: `setting` is excluded from the JSON export (device-local; a file must not be able to turn off the biometric lock). A pain entry requires at least one region (enforced in the repository). Plan items have no delete method by design.

Storage: SQLite on device via `expo-sqlite`, behind a typed repository layer (`src/db`). Nothing here leaves the device.

## Principles

- **Store only what a feature needs.** Every column has a stated reason (tables below).
- **Never lose data.** The plan engine moves items, it never deletes them: a moved item keeps its origin so it can be shown and undone. The app has no per-item hard delete for plan items; only "erase all my data".
- **Exportable.** Plain tables, TEXT ids, no engine-specific types, so one JSON file can round-trip everything (Prompt 2.2).
- **Validate in TypeScript, constrain lightly in SQL.** SQL `CHECK`s cover numeric ranges only. Vocabularies (pain types, triggers, regions) are TypeScript unions, so adding "Nausea" later needs no migration. Region codes are only ever added: the finer regions (upper arm, elbow, forearm, buttock, back of thigh, shin, calf, left/right chest, pelvis) were added without a migration, and the broad first-version codes (`arm_*`, `leg_*`, `chest`) stay valid for old entries and exports but are no longer offered in the map or list (`LEGACY_REGIONS` in `src/db/models.ts`).

## Conventions

| Topic | Choice | Why |
|---|---|---|
| Ids | `TEXT` (random UUID, made on device) | Safe to import/merge without id clashes; no autoincrement leaks. |
| Instants | `INTEGER` epoch milliseconds (UTC) | Sortable, timezone-proof. |
| Local day | `TEXT` `YYYY-MM-DD`, stored next to each instant that belongs to a day | "By day" queries and daily aggregates must follow the user's calendar day even after travel or DST. Derived at write time. |
| Booleans | `INTEGER` 0/1 | SQLite has no boolean. |
| Scales | `INTEGER` with `CHECK` | Energy/body/mind 1-5, pain 0-10. |
| Timestamps | `created_at`, `updated_at` (epoch ms) on mutable tables | Last-write-wins on import. |
| Migrations | Numbered, forward-only, each in one transaction, tracked with `PRAGMA user_version` | Tested from empty and from every earlier version. |

## ER diagram

```mermaid
erDiagram
    PROFILE
    CHECK_IN
    PAIN_ENTRY ||--o{ PAIN_ENTRY_REGION : "has"
    PAIN_ENTRY ||--o{ PAIN_ENTRY_TYPE : "has"
    PAIN_ENTRY ||--o{ PAIN_ENTRY_TRIGGER : "has"
    DAY_PLAN ||--o{ PLAN_ITEM : "contains (by day)"
    PLAN_ITEM
    CONDITION
    MEDICATION
    ALLERGY
    CLINICIAN
    EMERGENCY_CONTACT
    SETTING

    PROFILE {
        int id PK "always 1"
        text full_name
        text date_of_birth "nullable"
        text country_code "for emergency number"
    }
    CHECK_IN {
        text day PK
        int energy "1-5"
        int body "1-5"
        int mind "1-5"
        real sleep_hours "nullable"
        text notes "nullable"
    }
    PAIN_ENTRY {
        text id PK
        int occurred_at
        text day
        int strength "0-10"
        text duration_kind "nullable"
        int ongoing
        int mind_state "nullable 1-5"
        text note "nullable"
    }
    PAIN_ENTRY_REGION {
        text entry_id FK
        text region
        int strength "nullable 0-10"
    }
    PAIN_ENTRY_TYPE {
        text entry_id FK
        text type
    }
    PAIN_ENTRY_TRIGGER {
        text entry_id FK
        text trigger
    }
    DAY_PLAN {
        text day PK
        text mode
        int budget
        text reasoning
    }
    PLAN_ITEM {
        text id PK
        text day "nullable = backlog"
        text calendar_event_id "nullable"
        text title
        int start_at "nullable"
        int end_at "nullable"
        int cost_points
        text kind
        int essential
        text status
        text origin_day "nullable"
        int origin_start_at "nullable"
        int origin_end_at "nullable"
    }
    CONDITION {
        text id PK
        text name
        text kind "physical or mental"
        int since_year "nullable"
        text note "nullable"
    }
    MEDICATION {
        text id PK
        text name
        text dose "nullable"
        text schedule_note "nullable"
        text prescriber "nullable"
        int active
    }
    ALLERGY {
        text id PK
        text substance
        text reaction "nullable"
    }
    CLINICIAN {
        text id PK
        text name
        text speciality "nullable"
        text practice "nullable"
        text phone "nullable"
        text next_visit_day "nullable"
    }
    EMERGENCY_CONTACT {
        text id PK
        text name
        text relationship "nullable"
        text phone
        int sort_order
    }
    SETTING {
        text key PK
        text value
    }
```

`DAY_PLAN` and `PLAN_ITEM` relate by the `day` value (not a foreign key): a day plan can be regenerated and backlog items (no day) exist without one.

## Schema (migration 0001)

```sql
PRAGMA foreign_keys = ON;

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
```

## Why each field exists

| Table.field | Reason |
|---|---|
| `profile.full_name`, `date_of_birth` | Identity line on the one-page clinician summary. Both optional in the UI. |
| `profile.country_code` | Picks the local emergency number for Flare mode and "When to seek urgent help". Nothing else is derived from it. |
| `check_in.day` (PK) | One check-in per day; editing the same day updates the row. |
| `check_in.energy/body/mind` | The three 1-5 answers. Energy sets the day mode and budget. |
| `check_in.sleep_hours` | Optional. Plan engine input ("sleep, optional") and the "nights under 5 hours" insight. Not needed if she skips it. |
| `check_in.notes` | The check-in's free note from the brief. |
| `pain_entry.occurred_at` | When it happened (defaults to now, editable). Time-of-day patterns. |
| `pain_entry.day` | Local day for fast by-day queries and daily aggregates. |
| `pain_entry.strength` | Overall 0-10. The only required field besides one region. |
| `pain_entry.duration_kind` | One of just_now, an_hour, few_hours, all_day, on_and_off. Optional. |
| `pain_entry.ongoing` | The "Still happening now" switch. Separate from duration because both can be true. |
| `pain_entry.mind_state` | The mind row in the pain log (1-5, same scale as check-in mind). Enables "pain vs mood" without a separate mood table. |
| `pain_entry.note` | Free text / voice dictation result. Text only, no audio stored. |
| `pain_entry_region` | One row per body marker. `strength` is optional per-marker intensity because the concept shows a number on each marker. When null, the entry strength applies. |
| `pain_entry_type` | Feel chips (Burning, Aching, Stabbing, Throbbing, Tingling, Pressure, Cramping, Numb). |
| `pain_entry_trigger` | Trigger chips (Poor sleep, Stress, Weather, Activity, Hormones, Food, Not sure). Feeds insight rules. |
| `day_plan.mode`, `budget` | The day's mode and energy points. Mode is the five modes in the concept. |
| `day_plan.reasoning` | The saved "why this plan" text, so the screen shows what she saw when the plan was made. |
| `plan_item.day` | Day it is scheduled on. `NULL` = backlog task, not yet placed. |
| `plan_item.calendar_event_id` | Link to the device calendar event (Prompt 3.5). The only calendar data kept besides the title and times. |
| `plan_item.title`, `start_at`, `end_at` | What the plan list shows. Times null for untimed tasks. |
| `plan_item.cost_points` | Energy cost used by the budget rules. |
| `plan_item.kind` | event, task, rest, meal or medication. Rules treat them differently (rest blocks, essentials). |
| `plan_item.essential` | Essential items are never moved or shortened. |
| `plan_item.status` | The tag shown: kept, shortened, moved, optional, bonus. ("Essential" is shown from `essential`.) |
| `plan_item.origin_*` | Where the item was before a move or shortening. Powers "show where it went" and undo, and is what makes "never deleted" provable: every changed item still knows its original slot. |
| `condition.kind` | Physical or Mental tag from the passport. |
| `condition.since_year` | "since [year]" in the concept. Year only, not a full date. |
| `medication.*` | Name, dose, free-text "when" and prescriber, as in the concept. `active` hides stopped medication from the summary without deleting history. |
| `allergy` | Required by the passport and clinician summary. |
| `clinician.next_visit_day` | "next visit [date]" in the concept. Used for the "questions to ask" prompt later. |
| `emergency_contact.sort_order` | First contact is the one shown in Flare mode. |
| `setting` | Key/value for device-local preferences (biometric lock on/off, quiet mode until, onboarding done). Kept out of typed tables because settings change often and are not clinical data. |

## What is deliberately not stored

- No account, email, device id, location, or contacts-book data.
- No audio from voice input, only the dictated text.
- No calendar event details beyond id, title and times.
- No derived values that can be recomputed (daily aggregates, insights, pain-by-region maps), these are queries.
- No medication taken/skipped log and no reminder times yet: added in a Phase 4.1 migration when reminders are built, so we do not carry unused columns.

## Migration plan

| Migration | When | Adds |
|---|---|---|
| 0001 | Prompt 2.2 | Everything above. |
| 0002 (planned) | Prompt 4.1 | `medication_reminder(medication_id, time_of_day, ...)`, `medication_log(medication_id, scheduled_at, outcome)` |
| later | as needed | e.g. `lumen_calendar_event_id` on `plan_item` if Prompt 3.5 needs it |

Rules: forward-only; one transaction per migration; `user_version` bumped last; tests apply migrations from an empty DB and from each earlier version.

## Export format (preview for 2.2)

One JSON file: `{ "app": "lumen", "schemaVersion": 1, "exportedAt": <ms>, "tables": { "check_in": [...], ... } }`. Import validates `schemaVersion` and runs inside one transaction (all or nothing).

## Decisions I need from you

1. **Per-region intensity** (`pain_entry_region.strength`): the concept shows a number on each body marker, but the playbook only lists one `strength` per entry. I recommend keeping both (optional per region).
2. **`check_in.sleep_hours`**: not in the playbook's CheckIn list, but the plan engine and insights both use sleep. Recommend adding it as optional.
3. **`allergy` table**: the passport needs allergies but the playbook's entity list omits it. Recommend adding.
4. **`plan_item.origin_*` and `status`**: my way to guarantee "moved, never deleted" and support undo. Alternative: a separate `plan_item_history` table (more rows, more code). Recommend the columns.
5. **Backlog as `plan_item` with `day = NULL`** rather than a separate task table. Recommend.
6. **Medication reminders and logs deferred** to Phase 4.1.
7. **Instants as epoch ms plus a stored local `day`**, rather than ISO strings.
8. **Encryption at rest** is not part of this schema; Prompt 6.2 decides (SQLCipher or OS-level). The repository layer will not expose raw SQL, so it can be swapped.

If you approve as is, say "approved" and I'll move to Prompt 2.2 (migrations, repositories, tests, export/import). If you want changes, tell me which numbers.
