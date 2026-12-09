import type { Repositories } from '@/db';
import type { DayString } from '@/db/models';

const KEY = 'pain.checkSkipped';

/** "Not now" on the daily question is remembered for the day only, and never counted. */
export async function skippedToday(repos: Repositories, day: DayString): Promise<string[]> {
  const raw = await repos.settings.get(KEY);
  if (!raw) return [];
  try {
    const v = JSON.parse(raw) as { day?: string; ids?: unknown };
    return v.day === day && Array.isArray(v.ids) ? v.ids.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export async function skipForToday(repos: Repositories, day: DayString, id: string) {
  const ids = await skippedToday(repos, day);
  if (!ids.includes(id)) ids.push(id);
  await repos.settings.set(KEY, JSON.stringify({ day, ids }));
}
