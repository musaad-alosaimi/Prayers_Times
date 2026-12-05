import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import { adhanIdFor, findAdhan, RETIRED_CHANNELS, type Adhan } from './adhan';
import { buildNotificationPlan, type PlannedNotification } from './notification-plan';
import { currentLanguage } from '@/i18n/language';
import { STRINGS } from '@/i18n/strings';
import { useSettings } from '@/store/settings';
import AdhanNative from '../../modules/prayer-widget/adhan';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

const CHANNEL_IDS = { prayers: 'prayers', reminders: 'reminders' } as const;

function chosenAdhan(id: string | undefined): Adhan {
  return findAdhan(id ?? '', useSettings.getState().customAdhans);
}

function channelFor(entry: Pick<PlannedNotification, 'channel' | 'adhanId'>): string {
  return entry.channel === 'adhan' ? chosenAdhan(entry.adhanId).channelId : CHANNEL_IDS[entry.channel];
}

function soundFor(entry: Pick<PlannedNotification, 'channel' | 'adhanId'>): string {
  // Android 7 reads the sound from the notification itself, newer versions from the channel.
  if (entry.channel !== 'adhan' || Platform.OS !== 'android') return 'default';
  return chosenAdhan(entry.adhanId).file ?? 'default';
}

/** A channel's sound cannot change once created, so every recording has its own channel. */
async function ensureAdhanChannel(adhan: Adhan): Promise<void> {
  const text = STRINGS[currentLanguage()].notifications;
  const name = `${text.channelAdhan}: ${adhan.title[currentLanguage()]}`;
  if (adhan.file === null) {
    // Imported recordings live outside the app, which the notification library cannot point to.
    AdhanNative?.createChannel(adhan.channelId, name, adhan.sound);
    return;
  }
  await Notifications.setNotificationChannelAsync(adhan.channelId, {
    name,
    importance: Notifications.AndroidImportance.MAX,
    sound: adhan.file,
    vibrationPattern: [0, 400, 200, 400],
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
  });
}

async function ensureChannels(): Promise<void> {
  if (Platform.OS !== 'android') return;
  const text = STRINGS[currentLanguage()].notifications;
  const { alerts } = useSettings.getState();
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
    for (const id of RETIRED_CHANNELS) await Notifications.deleteNotificationChannelAsync(id);
    if (alerts.sound !== 'adhan') return;
    // Last, so that a problem with a sound file cannot stop the channels above.
    for (const id of new Set([adhanIdFor('dhuhr', alerts), adhanIdFor('fajr', alerts)])) {
      await ensureAdhanChannel(chosenAdhan(id));
    }
  } catch (error) {
    // Alerts still arrive on the default channel.
    console.warn('Could not create notification channels', error);
  }
}

export async function removeAdhanChannel(channelId: string): Promise<void> {
  if (Platform.OS === 'android') await Notifications.deleteNotificationChannelAsync(channelId);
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
  // The web preview cannot schedule alerts.
  if (Platform.OS === 'web') return;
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
    hijriOffset: settings.hijriOffset,
  });
  for (const entry of plan) {
    await Notifications.scheduleNotificationAsync({
      identifier: entry.id,
      content: { title: entry.title, body: entry.body, sound: soundFor(entry), data: { url: entry.url } },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: entry.date,
        channelId: channelFor(entry),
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
  const { alerts } = useSettings.getState();
  const test: Pick<PlannedNotification, 'channel' | 'adhanId'> =
    alerts.sound === 'adhan' ? { channel: 'adhan', adhanId: alerts.adhanId } : { channel: 'prayers' };
  await Notifications.scheduleNotificationAsync({
    content: { title: text.testTitle, body: text.testBody, sound: soundFor(test) },
    trigger: {
      type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
      seconds: 3,
      channelId: channelFor(test),
    },
  });
}

/** Turns alerts on, asking for permission first. Returns false when the user refuses. */
export async function enableNotifications(): Promise<boolean> {
  const granted = await requestNotificationPermission();
  useSettings.getState().update({ notificationsEnabled: granted });
  return granted;
}
