import type { Repositories } from '@/db';
import type { DayString } from '@/db/models';
import { addDays } from '@/lib/dates';

import { SUMMARY_DAYS, type SummaryData } from './summary';

const QUESTIONS_KEY = 'passport.questions';
const LOCK_KEY = 'passport.lock';
const MAX_QUESTION = 200;

export async function getQuestions(repos: Repositories): Promise<string[]> {
  const raw = await repos.settings.get(QUESTIONS_KEY);
  if (!raw) return [];
  try {
    const v: unknown = JSON.parse(raw);
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

export async function saveQuestions(repos: Repositories, qs: readonly string[]): Promise<void> {
  const clean = qs.map((q) => q.trim().slice(0, MAX_QUESTION)).filter(Boolean);
  if (clean.length) await repos.settings.set(QUESTIONS_KEY, JSON.stringify(clean));
  else await repos.settings.remove(QUESTIONS_KEY);
}

/** The passport lock is on unless she turns it off. */
export const getLockEnabled = (repos: Repositories) => repos.settings.getBool(LOCK_KEY, true);
export const setLockEnabled = (repos: Repositories, on: boolean) =>
  repos.settings.setBool(LOCK_KEY, on);

export async function loadSummaryData(repos: Repositories, today: DayString): Promise<SummaryData> {
  const from = addDays(today, -(SUMMARY_DAYS - 1));
  const [
    profile,
    conditions,
    medications,
    allergies,
    clinicians,
    emergencyContacts,
    pain,
    aggregates,
    plans,
    questions,
  ] = await Promise.all([
    repos.profile.get(),
    repos.conditions.list(),
    repos.medications.list(),
    repos.allergies.list(),
    repos.clinicians.list(),
    repos.emergencyContacts.list(),
    repos.painEntries.listBetween(from, today),
    repos.stats.dailyAggregates(from, today),
    repos.dayPlans.range(from, today),
    getQuestions(repos),
  ]);
  return {
    today,
    profile,
    conditions,
    medications,
    allergies,
    clinicians,
    emergencyContacts,
    pain,
    aggregates,
    plans,
    questions,
  };
}
