import { LATEST_VERSION } from './migrations';
import { EXPORT_TABLES, type ExportFile } from './exportImport';
import { createTestRepos } from './testing/nodeSqlite';
import { seedSample } from './testing/seed';
import { ValidationError } from './types';

async function seeded() {
  const t = await createTestRepos();
  await seedSample(t.repos);
  return t;
}

const withoutTime = (f: ExportFile) => ({ ...f, exportedAt: 0 });

describe('export', () => {
  it('writes every data table with a version header and omits device settings', async () => {
    const { repos, clock } = await seeded();
    const file = await repos.data.exportAll();
    expect(file).toMatchObject({
      app: 'lumen',
      schemaVersion: LATEST_VERSION,
      exportedAt: clock.now(),
    });
    expect(Object.keys(file.tables)).toEqual([...EXPORT_TABLES]);
    expect(file.tables.pain_entry).toHaveLength(4);
    expect(file.tables.plan_item).toHaveLength(3);
    expect(Object.keys(file.tables)).not.toContain('setting');
  });

  it('produces JSON text that parses back to the same file', async () => {
    const { repos } = await seeded();
    const text = await repos.data.exportJson();
    expect(await repos.data.parse(text)).toEqual(await repos.data.exportAll());
  });
});

describe('round trip', () => {
  it('imports a seeded export into a fresh database with identical contents', async () => {
    const a = await seeded();
    const text = await a.repos.data.exportJson();

    const b = await createTestRepos();
    const { rows } = await b.repos.data.importJson(text);
    expect(rows).toBeGreaterThan(20);

    expect(withoutTime(await b.repos.data.exportAll())).toEqual(
      withoutTime(await a.repos.data.exportAll()),
    );
    // And through the typed repositories, not just raw rows.
    expect(await b.repos.painEntries.listBetween('2026-12-01', '2026-12-31')).toEqual(
      await a.repos.painEntries.listBetween('2026-12-01', '2026-12-31'),
    );
    expect(await b.repos.planItems.listByDay('2026-12-07')).toEqual(
      await a.repos.planItems.listByDay('2026-12-07'),
    );
    expect(await b.repos.profile.get()).toEqual(await a.repos.profile.get());
    expect(await b.repos.emergencyContacts.list()).toEqual(await a.repos.emergencyContacts.list());
  });

  it('replaces existing data rather than merging', async () => {
    const a = await seeded();
    const text = await a.repos.data.exportJson();
    const b = await createTestRepos();
    await b.repos.allergies.add({ substance: 'Leftover', reaction: null });
    await b.repos.data.importJson(text);
    expect((await b.repos.allergies.list()).map((x) => x.substance)).toEqual(['Sample allergen']);
  });

  it('leaves device settings untouched on import', async () => {
    const a = await seeded();
    const text = await a.repos.data.exportJson();
    const b = await createTestRepos();
    await b.repos.settings.setBool('biometricLock', true);
    await b.repos.data.importJson(text);
    expect(await b.repos.settings.getBool('biometricLock', false)).toBe(true);
  });

  it('imports an empty database export', async () => {
    const a = await createTestRepos();
    const b = await seeded();
    expect((await b.repos.data.importJson(await a.repos.data.exportJson())).rows).toBe(0);
    expect(await b.repos.painEntries.latest()).toBeNull();
  });

  it('accepts a file with missing sections', async () => {
    const { repos } = await createTestRepos();
    const text = JSON.stringify({
      app: 'lumen',
      schemaVersion: LATEST_VERSION,
      tables: { allergy: [] },
    });
    expect((await repos.data.importJson(text)).rows).toBe(0);
  });
});

describe('import safety', () => {
  const good = async () => {
    const a = await seeded();
    return JSON.parse(await a.repos.data.exportJson()) as ExportFile;
  };

  it.each([
    ['not JSON', 'hello', /could not be read/],
    ['JSON null', 'null', /not a Lumen export/],
    [
      'another app',
      JSON.stringify({ app: 'other', schemaVersion: LATEST_VERSION, tables: {} }),
      /not a Lumen export/,
    ],
    ['no version', JSON.stringify({ app: 'lumen', tables: {} }), /no valid version/],
    [
      'fractional version',
      JSON.stringify({ app: 'lumen', schemaVersion: 1.5, tables: {} }),
      /no valid version/,
    ],
    [
      'newer version',
      JSON.stringify({ app: 'lumen', schemaVersion: 99, tables: {} }),
      /newer version/,
    ],
    ['no tables', JSON.stringify({ app: 'lumen', schemaVersion: 1 }), /no data/],
    [
      'unknown table',
      JSON.stringify({ app: 'lumen', schemaVersion: LATEST_VERSION, tables: { secrets: [] } }),
      /unknown section: secrets/,
    ],
    [
      'table not a list',
      JSON.stringify({ app: 'lumen', schemaVersion: LATEST_VERSION, tables: { allergy: {} } }),
      /damaged/,
    ],
    [
      'row not an object',
      JSON.stringify({ app: 'lumen', schemaVersion: LATEST_VERSION, tables: { allergy: [5] } }),
      /damaged/,
    ],
    [
      'row is a list',
      JSON.stringify({ app: 'lumen', schemaVersion: LATEST_VERSION, tables: { allergy: [[]] } }),
      /damaged/,
    ],
  ])('rejects a file that is %s', async (_n, text, message) => {
    const { repos } = await createTestRepos();
    await expect(repos.data.importJson(text)).rejects.toThrow(ValidationError);
    await expect(repos.data.importJson(text)).rejects.toThrow(message);
  });

  it.each([
    [
      'an unknown column',
      (f: ExportFile) => {
        f.tables.allergy[0]!.hacked = 'x';
      },
      /unknown field: hacked/,
    ],
    [
      'an out-of-range value',
      (f: ExportFile) => {
        f.tables.pain_entry[0]!.strength = 99;
      },
      /CHECK/,
    ],
    [
      'a broken reference',
      (f: ExportFile) => {
        f.tables.pain_entry_type[0]!.entry_id = 'ghost';
      },
      /FOREIGN KEY/,
    ],
    [
      'an empty row',
      (f: ExportFile) => {
        f.tables.allergy.push({});
      },
      /empty row/,
    ],
  ])(
    'rolls back everything when a row has %s, keeping current data',
    async (_n, damage, message) => {
      const file = await good();
      damage(file);
      const target = await createTestRepos();
      await target.repos.conditions.add({
        name: 'Keep me',
        kind: 'physical',
        sinceYear: null,
        note: null,
      });
      await expect(target.repos.data.importAll(file)).rejects.toThrow(message);
      expect((await target.repos.conditions.list()).map((c) => c.name)).toEqual(['Keep me']);
      expect(await target.repos.painEntries.latest()).toBeNull();
    },
  );
});

describe('erase all', () => {
  it('removes all health data but keeps device settings', async () => {
    const { repos, db } = await seeded();
    await repos.data.eraseAll();
    for (const t of EXPORT_TABLES) expect(await db.all(`SELECT * FROM ${t}`)).toEqual([]);
    expect(await repos.settings.getBool('biometricLock', false)).toBe(true);
  });
});
