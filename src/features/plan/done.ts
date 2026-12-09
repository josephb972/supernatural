import type { Repositories } from '@/db';
import type { DayString } from '@/db/models';

/**
 * Steps she marked done today. Kept as a device-local setting (like her other plan choices), not
 * as health data, so it needs no schema change and is not part of the export. Marking done never
 * moves, shortens or removes anything.
 */
const key = (day: DayString) => `plan.done.${day}`;

export async function loadDone(repos: Repositories, day: DayString): Promise<Set<string>> {
  const raw = await repos.settings.get(key(day));
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    return new Set(
      Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [],
    );
  } catch {
    return new Set();
  }
}

export async function setDone(
  repos: Repositories,
  day: DayString,
  id: string,
  done: boolean,
): Promise<Set<string>> {
  const set = await loadDone(repos, day);
  if (done) set.add(id);
  else set.delete(id);
  if (set.size) await repos.settings.set(key(day), JSON.stringify([...set]));
  else await repos.settings.remove(key(day));
  return set;
}
