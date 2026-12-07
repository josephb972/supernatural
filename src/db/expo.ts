/**
 * expo-sqlite adapter and production services. Thin by design; exercised on device, not in Jest.
 */
import { getRandomBytes, randomUUID } from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { openDatabaseAsync, type SQLiteDatabase } from 'expo-sqlite';

import { getOrCreateDbKey, keyPragma } from './dbKey';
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

/** Keychain / Keystore, only on this device and only while it is unlocked. Never backed up. */
const keyStore = {
  get: (k: string) => SecureStore.getItemAsync(k),
  set: (k: string, v: string) =>
    SecureStore.setItemAsync(k, v, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    }),
};

/** Opens the encrypted (SQLCipher) database. The key is created once and kept in the keychain. */
export async function openLumen(): Promise<Repositories> {
  const key = await getOrCreateDbKey(keyStore, getRandomBytes);
  const raw = await openDatabaseAsync(DB_NAME);
  await raw.execAsync(keyPragma(key));
  // Reading the schema proves the key is right; a wrong key or an old plain file fails here.
  await raw.getFirstAsync('SELECT count(*) FROM sqlite_master');
  return openRepositories(wrapExpoDb(raw), productionServices);
}
