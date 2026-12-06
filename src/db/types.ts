/** Minimal async SQLite surface. expo-sqlite implements it in the app, node:sqlite in tests. */
export type SqlValue = string | number | null;

export interface Db {
  exec(sql: string): Promise<void>;
  run(sql: string, params?: SqlValue[]): Promise<void>;
  all<T = Record<string, SqlValue>>(sql: string, params?: SqlValue[]): Promise<T[]>;
  get<T = Record<string, SqlValue>>(sql: string, params?: SqlValue[]): Promise<T | undefined>;
  /** Runs fn atomically: commits if it resolves, rolls back if it throws. Not re-entrant. */
  transaction<T>(fn: () => Promise<T>): Promise<T>;
}

/** Injected so tests are deterministic and the db layer has no platform imports. */
export interface Services {
  /** Current time, epoch ms. */
  now(): number;
  /** New unique id. */
  newId(): string;
}

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}
