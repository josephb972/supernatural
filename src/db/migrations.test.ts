import { LATEST_VERSION, MIGRATIONS, currentVersion, migrate, type Migration } from './migrations';
import { createMemoryDb } from './testing/nodeSqlite';

const tables = async (db: ReturnType<typeof createMemoryDb>) =>
  (
    await db.all<{ name: string }>(
      "SELECT name FROM sqlite_master WHERE type = 'table' ORDER BY name",
    )
  ).map((t) => t.name);

describe('migrations', () => {
  it('starts at version 0 and migrates an empty database to latest', async () => {
    const db = createMemoryDb();
    expect(await currentVersion(db)).toBe(0);
    expect(await migrate(db)).toBe(LATEST_VERSION);
    expect(await currentVersion(db)).toBe(LATEST_VERSION);
    expect(await tables(db)).toEqual(
      expect.arrayContaining([
        'allergy',
        'check_in',
        'clinician',
        'condition',
        'day_plan',
        'emergency_contact',
        'medication',
        'pain_entry',
        'pain_entry_region',
        'pain_entry_trigger',
        'pain_entry_type',
        'plan_item',
        'profile',
        'setting',
      ]),
    );
  });

  it('is idempotent', async () => {
    const db = createMemoryDb();
    await migrate(db);
    await db.run("INSERT INTO setting (key, value) VALUES ('a', 'b')");
    await migrate(db);
    expect(await db.all('SELECT * FROM setting')).toHaveLength(1);
  });

  it('refuses a database from a newer app version', async () => {
    const db = createMemoryDb();
    await db.exec(`PRAGMA user_version = ${LATEST_VERSION + 1}`);
    await expect(migrate(db)).rejects.toThrow(/newer than this app supports/);
  });

  it('upgrades from every earlier version and keeps existing data', async () => {
    const extra: Migration[] = [
      {
        version: LATEST_VERSION + 1,
        name: 'add_col',
        sql: 'ALTER TABLE allergy ADD COLUMN severity TEXT;',
      },
      {
        version: LATEST_VERSION + 2,
        name: 'add_table',
        sql: 'CREATE TABLE sample_extra (id TEXT PRIMARY KEY);',
      },
    ];
    const all = [...MIGRATIONS, ...extra];
    for (let from = 1; from <= all.length; from++) {
      const db = createMemoryDb();
      await migrate(db, all.slice(0, from));
      await db.run(
        "INSERT INTO allergy (id, substance, created_at, updated_at) VALUES ('a','x',1,1)",
      );
      expect(await currentVersion(db)).toBe(from);
      expect(await migrate(db, all)).toBe(all.length);
      expect(await currentVersion(db)).toBe(all.length);
      expect(await db.all('SELECT * FROM allergy')).toHaveLength(1);
      expect(await tables(db)).toContain('sample_extra');
    }
  });

  it('rolls a failed migration back completely and keeps the old version', async () => {
    const db = createMemoryDb();
    await migrate(db);
    const bad: Migration = {
      version: LATEST_VERSION + 1,
      name: 'broken',
      sql: 'CREATE TABLE half_done (id TEXT); THIS IS NOT SQL;',
    };
    await expect(migrate(db, [...MIGRATIONS, bad])).rejects.toThrow();
    expect(await currentVersion(db)).toBe(LATEST_VERSION);
    expect(await tables(db)).not.toContain('half_done');
  });

  it('migrates with no migrations defined (version stays 0)', async () => {
    const db = createMemoryDb();
    expect(await migrate(db, [])).toBe(0);
  });

  it('migration 4 turns existing pain entries into episodes, open when still happening', async () => {
    const db = createMemoryDb();
    await migrate(db, MIGRATIONS.slice(0, 3));
    const entry = (id: string, day: string, ongoing: number) =>
      db.run(
        `INSERT INTO pain_entry (id, occurred_at, day, strength, ongoing, created_at, updated_at)
         VALUES (?, 1, ?, 5, ?, 1, 1)`,
        [id, day, ongoing],
      );
    await entry('a', '2026-12-01', 0);
    await entry('b', '2026-12-02', 1);
    for (const id of ['a', 'b']) {
      await db.run("INSERT INTO pain_entry_region (entry_id, region) VALUES (?, 'neck')", [id]);
    }
    await migrate(db);
    const eps = await db.all<{ started_day: string; ended_day: string | null }>(
      'SELECT started_day, ended_day FROM pain_episode ORDER BY started_day',
    );
    expect(eps).toEqual([
      { started_day: '2026-12-01', ended_day: '2026-12-01' },
      { started_day: '2026-12-02', ended_day: null },
    ]);
    expect(await db.all('SELECT entry_id FROM pain_entry_region WHERE episode_id IS NULL')).toEqual(
      [],
    );
  });
});
