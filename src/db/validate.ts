import { isDayString } from '@/lib/dates';

import { ValidationError } from './types';

export function assertInt(name: string, v: unknown, min: number, max: number): asserts v is number {
  if (typeof v !== 'number' || !Number.isInteger(v) || v < min || v > max) {
    throw new ValidationError(`${name} must be a whole number from ${min} to ${max}`);
  }
}

export function assertOneOf<T extends string>(
  name: string,
  v: unknown,
  allowed: readonly T[],
): asserts v is T {
  if (typeof v !== 'string' || !allowed.includes(v as T)) {
    throw new ValidationError(`${name} must be one of: ${allowed.join(', ')}`);
  }
}

export function assertDay(name: string, v: unknown): asserts v is string {
  if (!isDayString(v)) throw new ValidationError(`${name} must be a valid YYYY-MM-DD date`);
}

export function assertText(name: string, v: unknown): asserts v is string {
  if (typeof v !== 'string' || v.trim() === '') {
    throw new ValidationError(`${name} must not be empty`);
  }
}

export function assertEpoch(name: string, v: unknown): asserts v is number {
  if (typeof v !== 'number' || !Number.isFinite(v) || v < 0) {
    throw new ValidationError(`${name} must be a valid time`);
  }
}

export const b2i = (b: boolean): number => (b ? 1 : 0);
export const i2b = (n: number): boolean => n === 1;
