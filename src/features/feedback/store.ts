import type { Repositories } from '@/db';
import type { DayString } from '@/db/models';

const KEY = 'pilot.feedback';
const MAX_TEXT = 500;
const MAX_ENTRIES = 60;

/** One day's feedback. Every answer is optional and can be left blank. */
export interface FeedbackEntry {
  day: DayString;
  /** How easy Lumen felt today, 1 (hard) to 5 (easy). */
  ease: 1 | 2 | 3 | 4 | 5 | null;
  helped: string;
  hard: string;
}

const clean = (s: unknown) => (typeof s === 'string' ? s.trim().slice(0, MAX_TEXT) : '');

export async function loadFeedback(repos: Repositories): Promise<FeedbackEntry[]> {
  const raw = await repos.settings.get(KEY);
  if (!raw) return [];
  try {
    const v: unknown = JSON.parse(raw);
    if (!Array.isArray(v)) return [];
    return v
      .filter(
        (e): e is Record<string, unknown> =>
          !!e && typeof e === 'object' && typeof (e as { day?: unknown }).day === 'string',
      )
      .map((e) => ({
        day: e.day as string,
        ease: [1, 2, 3, 4, 5].includes(e.ease as number) ? (e.ease as FeedbackEntry['ease']) : null,
        helped: clean(e.helped),
        hard: clean(e.hard),
      }))
      .sort((a, b) => a.day.localeCompare(b.day));
  } catch {
    return [];
  }
}

/** One entry per day; saving again edits it. An entry with no answers at all is not stored. */
export async function saveFeedback(repos: Repositories, e: FeedbackEntry): Promise<void> {
  const all = (await loadFeedback(repos)).filter((x) => x.day !== e.day);
  const entry = { ...e, helped: clean(e.helped), hard: clean(e.hard) };
  if (entry.ease !== null || entry.helped || entry.hard) all.push(entry);
  all.sort((a, b) => a.day.localeCompare(b.day));
  await repos.settings.set(KEY, JSON.stringify(all.slice(-MAX_ENTRIES)));
}

const EASE = ['', 'Very hard', 'Hard', 'Okay', 'Easy', 'Very easy'];

/** Plain text she can read, edit and send. Contains only what she wrote here. */
export function feedbackText(entries: readonly FeedbackEntry[]): string {
  if (entries.length === 0) return 'Lumen pilot feedback: nothing to share yet.';
  const lines = ['Lumen pilot feedback', ''];
  entries.forEach((e, i) => {
    lines.push(`Day ${i + 1} (${e.day})`);
    if (e.ease !== null) lines.push(`How it felt to use: ${e.ease} of 5, ${EASE[e.ease]}`);
    if (e.helped) lines.push(`Helped: ${e.helped}`);
    if (e.hard) lines.push(`Got in the way: ${e.hard}`);
    lines.push('');
  });
  return lines.join('\n').trim();
}
