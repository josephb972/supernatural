import type { Repositories } from '@/db';
import type { NotificationPort } from '@/features/reminders/ports';
import { syncReminders } from '@/features/reminders/service';
import type { EpochMs } from '@/db/models';

import { setFlareActive } from './store';

/**
 * Turns Flare mode on or off. Non-essential reminders stop while it is on
 * and return when it ends; medication reminders always stay.
 */
export async function setFlareMode(
  repos: Repositories,
  port: NotificationPort | null,
  now: EpochMs,
  on: boolean,
): Promise<void> {
  await setFlareActive(repos, on);
  if (port) await syncReminders(repos, port, now).catch(() => null);
}
