/** expo-notifications adapter. Thin on purpose; the rules live in model.ts and service.ts. */
import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

import type { NotificationPort, NotifyAccess, ReminderAction, ScheduledItem } from './ports';

const CHANNEL = 'reminders';
const MED_CATEGORY = 'lumen-medication';

const toAccess = (s: { granted: boolean; canAskAgain: boolean }): NotifyAccess =>
  s.granted ? 'granted' : s.canAskAgain ? 'undetermined' : 'denied';

let ready = false;
async function setup() {
  if (ready) return;
  ready = true;
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true,
      shouldShowList: true,
      shouldPlaySound: false,
      shouldSetBadge: false,
    }),
  });
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Gentle reminders',
      importance: AndroidImportance.DEFAULT,
      sound: null,
    });
  }
  await Notifications.setNotificationCategoryAsync(MED_CATEGORY, [
    { identifier: 'taken', buttonTitle: 'Taken', options: { opensAppToForeground: false } },
    { identifier: 'skipped', buttonTitle: 'Skip', options: { opensAppToForeground: false } },
    {
      identifier: 'snooze',
      buttonTitle: 'Snooze 10 min',
      options: { opensAppToForeground: false },
    },
  ]);
}

const ACTIONS: Record<string, ReminderAction> = {
  taken: 'taken',
  skipped: 'skipped',
  snooze: 'snooze',
};

async function schedule(i: ScheduledItem) {
  await Notifications.scheduleNotificationAsync({
    identifier: i.reminder.id,
    content: {
      title: i.title,
      body: i.body,
      sound: false,
      categoryIdentifier: i.reminder.kind === 'medication' ? MED_CATEGORY : undefined,
      data: { reminder: i.reminder, snoozes: i.snoozes },
    },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.DATE,
      date: new Date(i.at),
      channelId: CHANNEL,
    },
  });
}

export const expoNotificationPort: NotificationPort = {
  async access() {
    await setup();
    return toAccess(await Notifications.getPermissionsAsync());
  },
  async requestAccess() {
    await setup();
    return toAccess(await Notifications.requestPermissionsAsync());
  },
  async replaceAll(items) {
    await setup();
    await Notifications.cancelAllScheduledNotificationsAsync();
    for (const i of items) await schedule(i);
  },
  async scheduleOne(item) {
    await setup();
    await schedule(item);
  },
  onResponse(cb) {
    const sub = Notifications.addNotificationResponseReceivedListener((r) => {
      const data = r.notification.request.content.data as
        { reminder?: ScheduledItem['reminder']; snoozes?: number } | undefined;
      if (!data?.reminder) return;
      cb({
        action: ACTIONS[r.actionIdentifier] ?? 'open',
        item: { ...data.reminder, snoozes: data.snoozes ?? 0 },
      });
    });
    return () => sub.remove();
  },
};
