import type { Repositories } from '@/db';
import { EXPORT_TABLES } from '@/db';
import type { CalendarPort } from '@/lib/calendar/port';
import type { FilesPort } from '@/lib/files/ports';
import { localDay } from '@/lib/dates';

import type { NotificationPort } from '../reminders/ports';

export const EXPORT_MIME = 'application/json';

/** Writes the full export to a private temp file, opens the share sheet, then deletes the file. */
export async function exportData(
  repos: Repositories,
  files: FilesPort,
  now: number,
): Promise<void> {
  const json = await repos.data.exportJson();
  const uri = await files.writeTemp(`lumen-export-${localDay(now)}.json`, json);
  try {
    await files.share(uri, EXPORT_MIME, 'Lumen export');
  } finally {
    await files.remove(uri);
  }
}

export interface ImportPreview {
  text: string;
  /** Plain-language counts, e.g. "12 pain entries". */
  lines: string[];
  rows: number;
}

const LABELS: Partial<Record<(typeof EXPORT_TABLES)[number], [string, string]>> = {
  pain_entry: ['pain entry', 'pain entries'],
  check_in: ['check-in', 'check-ins'],
  condition: ['condition', 'conditions'],
  medication: ['medication', 'medications'],
  allergy: ['allergy', 'allergies'],
  clinician: ['care team member', 'care team members'],
  plan_item: ['plan item', 'plan items'],
  medication_log: ['medication note', 'medication notes'],
};

/** Reads and checks a file without changing anything. Throws a ValidationError in plain English. */
export async function previewImport(repos: Repositories, text: string): Promise<ImportPreview> {
  const file = await repos.data.parse(text);
  const lines: string[] = [];
  let rows = 0;
  for (const t of EXPORT_TABLES) {
    const n = file.tables[t].length;
    rows += n;
    const label = LABELS[t];
    if (label && n > 0) lines.push(`${n} ${n === 1 ? label[0] : label[1]}`);
  }
  return { text, lines, rows };
}

/** Replaces everything with the file (all or nothing). */
export async function applyImport(repos: Repositories, p: ImportPreview): Promise<void> {
  await repos.data.importJson(p.text);
}

/**
 * Erases all health data and device settings, cancels reminders, removes Lumen's calendar copies
 * and leftover files. Her own calendar events are never touched.
 */
export async function eraseEverything(
  repos: Repositories,
  o: {
    notifications: NotificationPort | null;
    calendar: CalendarPort | null;
    files: FilesPort | null;
  },
): Promise<void> {
  if (o.calendar) {
    for (const key of await repos.settings.keysWithPrefix('calendar.copy.')) {
      try {
        const raw = await repos.settings.get(key);
        const id = (JSON.parse(raw ?? '{}') as { eventId?: string }).eventId;
        if (id) await o.calendar.deleteLumenEvent(id);
      } catch {
        // The copy is already gone or unreadable; carry on erasing.
      }
    }
  }
  await repos.data.eraseAll();
  await repos.settings.clear();
  await o.notifications?.replaceAll([]).catch(() => {});
  await o.files?.clearTemp();
}
