import type { NotificationPort, NotifyAccess, ReminderResponse, ScheduledItem } from './ports';

export interface FakeNotifications extends NotificationPort {
  access_: NotifyAccess;
  scheduled: ScheduledItem[];
  calls: string[];
  emit(r: ReminderResponse): void;
}

export function fakeNotifications(
  initial: NotifyAccess = 'granted',
  afterPrompt: NotifyAccess = 'granted',
): FakeNotifications {
  const listeners = new Set<(r: ReminderResponse) => void>();
  const f: FakeNotifications = {
    access_: initial,
    scheduled: [],
    calls: [],
    access: async () => f.access_,
    requestAccess: async () => {
      f.calls.push('request');
      f.access_ = afterPrompt;
      return f.access_;
    },
    replaceAll: async (items) => {
      f.calls.push('replaceAll');
      f.scheduled = [...items];
    },
    scheduleOne: async (i) => {
      f.calls.push('scheduleOne');
      f.scheduled.push(i);
    },
    onResponse: (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    emit: (r) => listeners.forEach((l) => l(r)),
  };
  return f;
}
