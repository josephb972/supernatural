import type { Repositories } from '@/db';

import {
  DEFAULT_CONFIG,
  DEFAULT_MAX_PER_DAY,
  MAX_PER_DAY_LIMIT,
  MAX_TIMES_PER_MED,
  parseTime,
  type Quiet,
  type ReminderConfig,
} from './model';

const CONFIG_KEY = 'reminders.config';
const QUIET_KEY = 'reminders.quiet';
const FLARE_DISMISS = 'flare.dismissed';

const cleanTimes = (xs: unknown): string[] =>
  Array.isArray(xs)
    ? [...new Set(xs.filter((x): x is string => typeof x === 'string' && parseTime(x) !== null))]
        .sort()
        .slice(0, MAX_TIMES_PER_MED)
    : [];

/** Reads the config, ignoring anything damaged rather than failing. */
export async function loadConfig(repos: Repositories): Promise<ReminderConfig> {
  const raw = await repos.settings.get(CONFIG_KEY);
  if (!raw) return DEFAULT_CONFIG;
  try {
    const c = JSON.parse(raw) as Partial<ReminderConfig> | null;
    const med: Record<string, string[]> = {};
    for (const [id, times] of Object.entries(c?.medication ?? {})) {
      const t = cleanTimes(times);
      if (t.length) med[id] = t;
    }
    const slot = (v: unknown, d: { on: boolean; time: string }) => {
      const s = v as { on?: unknown; time?: unknown } | undefined;
      return {
        on: s?.on === true,
        time: typeof s?.time === 'string' && parseTime(s.time) ? s.time : d.time,
      };
    };
    const max = Number(c?.maxPerDay);
    return {
      medication: med,
      morning: slot(c?.morning, DEFAULT_CONFIG.morning),
      evening: slot(c?.evening, DEFAULT_CONFIG.evening),
      maxPerDay:
        Number.isInteger(max) && max >= 1 && max <= MAX_PER_DAY_LIMIT ? max : DEFAULT_MAX_PER_DAY,
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

export const saveConfig = (repos: Repositories, c: ReminderConfig) =>
  repos.settings.set(CONFIG_KEY, JSON.stringify(c));

export async function loadQuiet(repos: Repositories): Promise<Quiet> {
  const v = await repos.settings.get(QUIET_KEY);
  if (v === 'indefinite') return { kind: 'indefinite' };
  const n = Number(v);
  return v !== null && Number.isFinite(n) ? { kind: 'until', until: n } : { kind: 'off' };
}

export async function saveQuiet(repos: Repositories, q: Quiet): Promise<void> {
  if (q.kind === 'off') await repos.settings.remove(QUIET_KEY);
  else
    await repos.settings.set(QUIET_KEY, q.kind === 'indefinite' ? 'indefinite' : String(q.until));
}

export { FLARE_DISMISS };
