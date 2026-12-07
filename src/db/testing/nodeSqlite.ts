/** Test-only adapters: a real in-memory SQLite (node:sqlite) behind the Db interface. */
import { DatabaseSync } from 'node:sqlite';

import { createRepositories, type Repositories } from '../index';
import { migrate } from '../migrations';
import type { Db, Services, SqlValue } from '../types';

export function createMemoryDb(): Db {
  const raw = new DatabaseSync(':memory:');
  raw.exec('PRAGMA foreign_keys = ON');
  let inTx = false;
  return {
    exec: async (sql) => {
      raw.exec(sql);
    },
    run: async (sql, params = []) => {
      raw.prepare(sql).run(...params);
    },
    all: async <T>(sql: string, params: SqlValue[] = []) =>
      raw.prepare(sql).all(...params) as unknown as T[],
    get: async <T>(sql: string, params: SqlValue[] = []) =>
      raw.prepare(sql).get(...params) as unknown as T | undefined,
    transaction: async (fn) => {
      if (inTx) throw new Error('Nested transactions are not supported');
      inTx = true;
      raw.exec('BEGIN');
      try {
        const result = await fn();
        raw.exec('COMMIT');
        return result;
      } catch (e) {
        raw.exec('ROLLBACK');
        throw e;
      } finally {
        inTx = false;
      }
    },
  };
}

export interface TestClock extends Services {
  set(ms: number): void;
}

/** Deterministic ids (`id-1`, `id-2`...) and a settable clock. */
export function fakeServices(start = new Date(2026, 11, 6, 9, 0).getTime()): TestClock {
  let t = start;
  let n = 0;
  return {
    now: () => t,
    newId: () => `id-${++n}`,
    set: (ms) => {
      t = ms;
    },
  };
}

export async function createTestRepos(): Promise<{
  db: Db;
  repos: Repositories;
  clock: TestClock;
}> {
  const db = createMemoryDb();
  const clock = fakeServices();
  await migrate(db);
  return { db, repos: createRepositories(db, clock), clock };
}
