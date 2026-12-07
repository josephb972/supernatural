import { DAY_MODES, type DayMode, type DayString, type EpochMs } from '@/db/models';
import type { Repositories } from '@/db';

/** Per-day choices she made on the plan screen. Device-local settings, not health data. */
export interface PlanChoices {
  /** A mode she picked (or the lightened mode). null = let the check-in decide. */
  override: DayMode | null;
  /** "Lighten the rest of today": only re-plan from this time. */
  from: EpochMs | null;
  /** Items she chose to keep after undoing a move. */
  pinned: string[];
}

const key = (what: string, day: DayString) => `plan.${what}.${day}`;

export async function loadChoices(repos: Repositories, day: DayString): Promise<PlanChoices> {
  const s = repos.settings;
  const [mode, from, pinned] = await Promise.all([
    s.get(key('override', day)),
    s.get(key('from', day)),
    s.get(key('pinned', day)),
  ]);
  let ids: string[] = [];
  try {
    const parsed: unknown = pinned ? JSON.parse(pinned) : [];
    if (Array.isArray(parsed)) ids = parsed.filter((x): x is string => typeof x === 'string');
  } catch {
    ids = [];
  }
  const fromMs = from === null ? null : Number(from);
  return {
    override: (DAY_MODES as readonly string[]).includes(mode ?? '') ? (mode as DayMode) : null,
    from: fromMs !== null && Number.isFinite(fromMs) ? fromMs : null,
    pinned: ids,
  };
}

export async function saveChoices(
  repos: Repositories,
  day: DayString,
  c: PlanChoices,
): Promise<void> {
  const s = repos.settings;
  if (c.override) await s.set(key('override', day), c.override);
  else await s.remove(key('override', day));
  if (c.from !== null) await s.set(key('from', day), String(c.from));
  else await s.remove(key('from', day));
  if (c.pinned.length) await s.set(key('pinned', day), JSON.stringify(c.pinned));
  else await s.remove(key('pinned', day));
}

/** A fresh check-in starts a fresh plan: forget the mode she picked earlier. */
export async function clearChoices(repos: Repositories, day: DayString): Promise<void> {
  await saveChoices(repos, day, { override: null, from: null, pinned: [] });
}
