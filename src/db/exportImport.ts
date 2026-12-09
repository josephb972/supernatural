import { BACKFILL_EPISODES_SQL, LATEST_VERSION } from './migrations';
import { ValidationError, type Db, type Services, type SqlValue } from './types';

export const EXPORT_APP = 'lumen';

/**
 * Tables included in a data export, in dependency order (parents before children).
 * `setting` is deliberately excluded: it is device-local (biometric lock, quiet mode), and a
 * file must never be able to switch off a security setting.
 */
export const EXPORT_TABLES = [
  'profile',
  'check_in',
  'pain_entry',
  'pain_episode',
  'pain_entry_region',
  'pain_entry_type',
  'pain_entry_trigger',
  'day_plan',
  'plan_item',
  'condition',
  'medication',
  'medication_log',
  'allergy',
  'clinician',
  'emergency_contact',
] as const;
export type ExportTable = (typeof EXPORT_TABLES)[number];

type Row = Record<string, SqlValue>;

export interface ExportFile {
  app: typeof EXPORT_APP;
  schemaVersion: number;
  exportedAt: number;
  tables: Record<ExportTable, Row[]>;
}

async function columnsOf(db: Db, table: string): Promise<string[]> {
  const info = await db.all<{ name: string }>(`PRAGMA table_info(${table})`);
  return info.map((c) => c.name);
}

export function exportImport(db: Db, s: Services) {
  async function exportAll(): Promise<ExportFile> {
    const tables = {} as Record<ExportTable, Row[]>;
    for (const t of EXPORT_TABLES) tables[t] = await db.all<Row>(`SELECT * FROM ${t}`);
    return { app: EXPORT_APP, schemaVersion: LATEST_VERSION, exportedAt: s.now(), tables };
  }

  /** Parses and checks the shape of a file. Throws ValidationError with a plain-language message. */
  async function parse(text: string): Promise<ExportFile> {
    let data: unknown;
    try {
      data = JSON.parse(text);
    } catch {
      throw new ValidationError('This file is not a Lumen export (it could not be read).');
    }
    const f = data as Partial<ExportFile> | null;
    if (!f || typeof f !== 'object' || f.app !== EXPORT_APP) {
      throw new ValidationError('This file is not a Lumen export.');
    }
    if (
      typeof f.schemaVersion !== 'number' ||
      !Number.isInteger(f.schemaVersion) ||
      f.schemaVersion < 1
    ) {
      throw new ValidationError('This export has no valid version.');
    }
    if (f.schemaVersion > LATEST_VERSION) {
      throw new ValidationError(
        'This export was made by a newer version of Lumen. Please update the app.',
      );
    }
    if (!f.tables || typeof f.tables !== 'object') {
      throw new ValidationError('This export has no data.');
    }
    const known = new Set<string>(EXPORT_TABLES);
    for (const name of Object.keys(f.tables)) {
      if (!known.has(name))
        throw new ValidationError(`This export contains an unknown section: ${name}.`);
    }
    for (const t of EXPORT_TABLES) {
      const rows = (f.tables as Record<string, unknown>)[t];
      if (rows === undefined) continue;
      if (
        !Array.isArray(rows) ||
        rows.some((r) => r === null || typeof r !== 'object' || Array.isArray(r))
      ) {
        throw new ValidationError(`The "${t}" section of this export is damaged.`);
      }
    }
    const tables = {} as Record<ExportTable, Row[]>;
    for (const t of EXPORT_TABLES)
      tables[t] = ((f.tables as Record<string, Row[]>)[t] ?? []) as Row[];
    return {
      app: EXPORT_APP,
      schemaVersion: f.schemaVersion,
      exportedAt: Number(f.exportedAt ?? 0),
      tables,
    };
  }

  async function eraseAll(): Promise<void> {
    await db.transaction(async () => {
      for (const t of [...EXPORT_TABLES].reverse()) await db.run(`DELETE FROM ${t}`);
    });
  }

  /**
   * Replaces all data with the file's contents, all or nothing: any bad row (unknown column,
   * range violation, broken reference) rolls the whole import back and keeps the current data.
   */
  async function importAll(file: ExportFile): Promise<{ rows: number }> {
    let rows = 0;
    await db.transaction(async () => {
      for (const t of [...EXPORT_TABLES].reverse()) await db.run(`DELETE FROM ${t}`);
      for (const t of EXPORT_TABLES) {
        const allowed = new Set(await columnsOf(db, t));
        for (const row of file.tables[t]) {
          const cols = Object.keys(row);
          if (cols.length === 0) throw new ValidationError(`An empty row was found in "${t}".`);
          for (const c of cols) {
            if (!allowed.has(c)) throw new ValidationError(`"${t}" has an unknown field: ${c}.`);
          }
          await db.run(
            `INSERT INTO ${t} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`,
            cols.map((c) => row[c] as SqlValue),
          );
          rows++;
        }
      }
      // Files from before pain episodes have none: build them from the entries.
      if (file.schemaVersion < 4) await db.exec(BACKFILL_EPISODES_SQL);
    });
    return { rows };
  }

  return {
    exportAll,
    exportJson: async (): Promise<string> => JSON.stringify(await exportAll(), null, 2),
    parse,
    importAll,
    importJson: async (text: string): Promise<{ rows: number }> => importAll(await parse(text)),
    eraseAll,
  };
}
