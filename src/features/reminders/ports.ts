import type { PlannedReminder } from './model';

export type NotifyAccess = 'granted' | 'denied' | 'undetermined';

export interface ScheduledItem {
  reminder: Pick<PlannedReminder, 'id' | 'kind' | 'medicationId' | 'time'>;
  at: number;
  title: string;
  body: string;
  /** How many times this one has been snoozed. */
  snoozes: number;
}

export type ReminderAction = 'taken' | 'skipped' | 'snooze' | 'open';

export interface ReminderResponse {
  action: ReminderAction;
  item: ScheduledItem['reminder'] & { snoozes: number };
}

export interface NotificationPort {
  access(): Promise<NotifyAccess>;
  requestAccess(): Promise<NotifyAccess>;
  /** Cancels everything Lumen scheduled and schedules these instead. */
  replaceAll(items: readonly ScheduledItem[]): Promise<void>;
  scheduleOne(item: ScheduledItem): Promise<void>;
  /** Listens for taps and action buttons. Returns an unsubscribe function. */
  onResponse(cb: (r: ReminderResponse) => void): () => void;
}
