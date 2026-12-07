import type { Db } from '../types';

/** Device-local preferences (biometric lock, quiet mode...). Not part of the data export. */
export function settingRepo(db: Db) {
  const repo = {
    async get(key: string): Promise<string | null> {
      const r = await db.get<{ value: string }>('SELECT value FROM setting WHERE key = ?', [key]);
      return r?.value ?? null;
    },
    async set(key: string, value: string): Promise<void> {
      await db.run(
        'INSERT INTO setting (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
        [key, value],
      );
    },
    async getBool(key: string, fallback: boolean): Promise<boolean> {
      const v = await repo.get(key);
      return v === null ? fallback : v === 'true';
    },
    async setBool(key: string, value: boolean): Promise<void> {
      await repo.set(key, value ? 'true' : 'false');
    },
    /** Keys that start with a prefix, e.g. `calendar.copy.`. */
    async keysWithPrefix(prefix: string): Promise<string[]> {
      const rows = await db.all<{ key: string }>(
        'SELECT key FROM setting WHERE substr(key, 1, ?) = ? ORDER BY key',
        [prefix.length, prefix],
      );
      return rows.map((r) => r.key);
    },
    /** Forgets every device setting (used by "Erase everything"). */
    async clear(): Promise<void> {
      await db.run('DELETE FROM setting');
    },
    async remove(key: string): Promise<void> {
      await db.run('DELETE FROM setting WHERE key = ?', [key]);
    },
  };
  return repo;
}
