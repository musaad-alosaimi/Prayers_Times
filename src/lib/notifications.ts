import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { buildNotificationPlan } from './notification-plan';
import { currentLanguage } from '@/i18n/language';
import { STRINGS } from '@/i18n/strings';
import { useSettings } from '@/store/settings';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

async function ensureChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;
  const text = STRINGS[currentLanguage()].notifications;
  try {
    await Notifications.setNotificationChannelAsync('prayers', {
      name: text.channelPrayers,
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 400, 200, 400],
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    });
    await Notifications.setNotificationChannelAsync('reminders', {
      name: text.channelReminders,
      importance: Notifications.AndroidImportance.HIGH,
    });
  } catch (error) {
    // Alerts still arrive on the default channel.
    console.warn('Could not create notification channels', error);
  }
}

export async function hasNotificationPermission(): Promise<boolean> {
  return (await Notifications.getPermissionsAsync()).granted;
}

export async function requestNotificationPermission(): Promise<boolean> {
  // Android 13 only shows the permission dialog once a channel exists.
  await ensureChannels();
  if (await hasNotificationPermission()) return true;
  return (await Notifications.requestPermissionsAsync()).granted;
}

async function reschedule(): Promise<void> {
  const settings = useSettings.getState();
  await Notifications.cancelAllScheduledNotificationsAsync();
  if (!settings.notificationsEnabled || !settings.location) return;
  if (!(await hasNotificationPermission())) return;
  await ensureChannels();

  const plan = buildNotificationPlan({
    now: new Date(),
    place: settings.location,
    calc: settings.calc,
    alerts: settings.alerts,
    language: currentLanguage(),
    clock: settings.clock,
  });
  for (const entry of plan) {
    await Notifications.scheduleNotificationAsync({
      identifier: entry.id,
      content: { title: entry.title, body: entry.body, sound: 'default', data: { url: entry.url } },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: entry.date,
        channelId: entry.channel,
      },
    });
  }
}

let queue: Promise<void> = Promise.resolve();

/** Replaces all pending alerts. Calls are serialised so two runs never interleave. */
export function rescheduleNotifications(): Promise<void> {
  queue = queue.then(reschedule).catch((error) => {
    console.warn('Could not schedule notifications', error);
  });
  return queue;
}

export async function sendTestNotification(): Promise<void> {
  await ensureChannels();
  const text = STRINGS[currentLanguage()].notifications;
  await Notifications.scheduleNotificationAsync({
    content: { title: text.testTitle, body: text.testBody, sound: 'default' },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 3,
      channelId: 'prayers',
    },
  });
}

/** Turns alerts on, asking for permission first. Returns false when the user refuses. */
export async function enableNotifications(): Promise<boolean> {
  const granted = await requestNotificationPermission();
  useSettings.getState().update({ notificationsEnabled: granted });
  return granted;
}
