/**
 * expo-sqlite adapter and production services. Thin by design; exercised on device, not in Jest.
 */
import { randomUUID } from 'expo-crypto';
import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

import { openRepositories, type Repositories } from './index';
import type { Db, Services, SqlValue } from './types';

export function wrapExpoDb(raw: SQLiteDatabase): Db {
  return {
    exec: (sql) => raw.execAsync(sql),
    run: async (sql, params = []) => {
      await raw.runAsync(sql, params);
    },
    all: (sql, params = []) => raw.getAllAsync(sql, params as SqlValue[]),
    get: async (sql, params = []) =>
      (await raw.getFirstAsync(sql, params as SqlValue[])) ?? undefined,
    transaction: async (fn) => {
      let result!: Awaited<ReturnType<typeof fn>>;
      await raw.withTransactionAsync(async () => {
        result = await fn();
      });
      return result;
    },
  };
}

export const productionServices: Services = {
  now: () => Date.now(),
  newId: () => randomUUID(),
};

const DB_NAME = 'lumen.db';

export async function openLumen(): Promise<Repositories> {
  const raw = await openDatabaseAsync(DB_NAME);
  return openRepositories(wrapExpoDb(raw), productionServices);
}
