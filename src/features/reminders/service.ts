import type { Repositories } from '@/db';
import { localDay } from '@/lib/dates';

import { planReminders, reminderText, SNOOZE_MINUTES, MAX_SNOOZES, type Plan } from './model';
import type { NotificationPort, ReminderResponse, ScheduledItem } from './ports';
import { loadConfig, loadQuiet } from './store';
import { isFlareActive } from '../flare/store';

/**
 * Re-plans and re-schedules everything. Safe to call often: it replaces, never adds.
 * Does nothing (and asks for nothing) until she has allowed notifications.
 */
export async function syncReminders(
  repos: Repositories,
  port: NotificationPort,
  now: number,
): Promise<Plan | null> {
  if ((await port.access()) !== 'granted') return null;
  const [config, quiet, meds, flare] = await Promise.all([
    loadConfig(repos),
    loadQuiet(repos),
    repos.medications.list(),
    isFlareActive(repos),
  ]);
  const plan = planReminders({
    config,
    activeMedicationIds: new Set(meds.filter((m) => m.active).map((m) => m.id)),
    quiet,
    flare,
    now,
    today: localDay(now),
  });
  await port.replaceAll(
    plan.planned.map((p): ScheduledItem => ({
      reminder: { id: p.id, kind: p.kind, medicationId: p.medicationId, time: p.time },
      at: p.at,
      ...reminderText[p.kind],
      snoozes: 0,
    })),
  );
  return plan;
}

/** Handles a tap or button on a notification. "Taken" and "Skip" are recorded; nothing is judged. */
export async function handleResponse(
  repos: Repositories,
  port: NotificationPort,
  r: ReminderResponse,
  now: number,
): Promise<void> {
  const { action, item } = r;
  if (item.kind !== 'medication' || !item.medicationId) return;
  if (action === 'taken' || action === 'skipped') {
    await repos.medicationLog.record({
      medicationId: item.medicationId,
      status: action,
      scheduledTime: item.time,
    });
  } else if (action === 'snooze' && item.snoozes < MAX_SNOOZES) {
    await port.scheduleOne({
      reminder: {
        id: `${item.id}:snooze${item.snoozes + 1}`,
        kind: item.kind,
        medicationId: item.medicationId,
        time: item.time,
      },
      at: now + SNOOZE_MINUTES * 60_000,
      ...reminderText.medication,
      snoozes: item.snoozes + 1,
    });
  }
}
