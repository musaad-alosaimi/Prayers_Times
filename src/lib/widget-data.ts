import { addDays, civilDateOf, weekdayOf } from './civil-date';
import { formatHijri, formatTime, type ClockStyle } from './format';
import { toHijri } from './hijri';
import { computeDay, SALAH_KEYS, type CalcSettings, type Place } from './prayer-times';
import { STRINGS, type Language } from '@/i18n/strings';

/** How far ahead the widget can run without the app being opened. */
export const WIDGET_DAYS = 30;

/** Everything the widget shows, already translated and formatted. Read by PrayerWidget.kt. */
export type WidgetData = {
  rtl: boolean;
  place: string;
  /** Shown once the saved days have run out. */
  stale: string;
  days: {
    hijri: string;
    prayers: { at: number; name: string; time: string }[];
  }[];
};

export function buildWidgetData(input: {
  now: Date;
  place: Place & { name: Record<Language, string> };
  calc: CalcSettings;
  language: Language;
  clock: ClockStyle;
  hijriOffset: number;
}): WidgetData {
  const { now, place, calc, language, clock, hijriOffset } = input;
  const strings = STRINGS[language];
  const start = civilDateOf(now, place.timeZone);
  const days: WidgetData['days'] = [];
  // Starts at yesterday: at high latitudes Isha can fall after midnight.
  for (let offset = -1; offset < WIDGET_DAYS; offset++) {
    const day = computeDay(addDays(start, offset), place, calc);
    days.push({
      hijri: formatHijri(toHijri(day.date, hijriOffset), language),
      prayers: SALAH_KEYS.map((key) => ({
        at: day.times[key].getTime(),
        name: key === 'dhuhr' && weekdayOf(day.date) === 5 ? strings.jumuah : strings.prayers[key],
        // Without AM/PM: five times have to fit side by side.
        time: formatTime(day.times[key], { timeZone: place.timeZone, clock, language })
          .replace(new RegExp(`\\s(${strings.am}|${strings.pm})$`), ''),
      })),
    });
  }
  return { rtl: language === 'ar', place: place.name[language], stale: strings.widget.stale, days };
}
