import { addDays, civilDateOf, dateKey } from './civil-date';
import { formatTime, localizeDigits, type ClockStyle } from './format';
import { computeDay, PRAYER_KEYS, type CalcSettings, type Place, type PrayerKey } from './prayer-times';
import { STRINGS, type Language } from '@/i18n/strings';

/** iOS keeps at most 64 pending local notifications. The margin leaves room for tests. */
export const MAX_PENDING = 60;
const MAX_DAYS = 30;
const AZKAR_DELAY_MINUTES = 30;

export type AlertSettings = {
  prayers: Record<PrayerKey, boolean>;
  preReminderMinutes: number;
  azkarReminders: boolean;
};

export type PlannedNotification = {
  id: string;
  date: Date;
  title: string;
  body: string;
  channel: 'prayers' | 'reminders';
  /** Route opened when the notification is tapped. */
  url: string;
};

export function buildNotificationPlan(input: {
  now: Date;
  place: Place;
  calc: CalcSettings;
  alerts: AlertSettings;
  language: Language;
  clock: ClockStyle;
  limit?: number;
}): PlannedNotification[] {
  const { now, place, calc, alerts, language, clock, limit = MAX_PENDING } = input;
  const strings = STRINGS[language];
  const text = strings.notifications;
  const start = civilDateOf(now, place.timeZone);
  const time = (date: Date) => formatTime(date, { timeZone: place.timeZone, clock, language });
  const plan: PlannedNotification[] = [];

  // Start at yesterday: at high latitudes Isha can fall after midnight.
  for (let offset = -1; offset < MAX_DAYS; offset++) {
    const day = computeDay(addDays(start, offset), place, calc);
    const stamp = dateKey(day.date);
    const batch: PlannedNotification[] = [];

    for (const key of PRAYER_KEYS) {
      if (!alerts.prayers[key]) continue;
      const at = day.times[key];
      const name = strings.prayers[key];
      batch.push({
        id: `prayer-${key}-${stamp}`,
        date: at,
        title: key === 'sunrise' ? text.sunriseTitle : text.prayerTitle(name),
        body: key === 'sunrise' ? text.sunriseBody(time(at)) : text.prayerBody(name, time(at)),
        channel: 'prayers',
        url: '/',
      });
      if (alerts.preReminderMinutes > 0 && key !== 'sunrise') {
        batch.push({
          id: `before-${key}-${stamp}`,
          date: new Date(at.getTime() - alerts.preReminderMinutes * 60_000),
          title: text.preTitle(name),
          body: text.preBody(localizeDigits(alerts.preReminderMinutes, language), time(at)),
          channel: 'reminders',
          url: '/',
        });
      }
    }

    if (alerts.azkarReminders) {
      const reminders = [
        { id: 'morning', after: day.times.fajr, title: text.morningTitle },
        { id: 'evening', after: day.times.asr, title: text.eveningTitle },
      ];
      for (const reminder of reminders) {
        batch.push({
          id: `azkar-${reminder.id}-${stamp}`,
          date: new Date(reminder.after.getTime() + AZKAR_DELAY_MINUTES * 60_000),
          title: reminder.title,
          body: text.azkarBody,
          channel: 'reminders',
          url: `/azkar/${reminder.id}`,
        });
      }
    }

    plan.push(...batch.filter((entry) => entry.date.getTime() > now.getTime()));
    if (plan.length >= limit) break;
  }

  return plan.sort((a, b) => a.date.getTime() - b.date.getTime()).slice(0, limit);
}
