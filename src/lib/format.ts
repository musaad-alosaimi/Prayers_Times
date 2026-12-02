import { getZonedParts, weekdayOf, type CivilDate } from './civil-date';
import type { HijriDate } from './hijri';
import { STRINGS, type Language } from '@/i18n/strings';

export type ClockStyle = '12' | '24';

const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export function localizeDigits(value: string | number, language: Language): string {
  const text = String(value);
  return language === 'ar' ? text.replace(/\d/g, (digit) => ARABIC_DIGITS[Number(digit)]) : text;
}

const pad = (value: number) => String(value).padStart(2, '0');

export type FormattedTime = { clock: string; period: string };

export function splitTime(
  date: Date,
  options: { timeZone?: string; clock: ClockStyle; language: Language },
): FormattedTime {
  const { hour, minute } = getZonedParts(date, options.timeZone);
  if (options.clock === '24') {
    return { clock: localizeDigits(`${pad(hour)}:${pad(minute)}`, options.language), period: '' };
  }
  const strings = STRINGS[options.language];
  return {
    clock: localizeDigits(`${hour % 12 || 12}:${pad(minute)}`, options.language),
    period: hour < 12 ? strings.am : strings.pm,
  };
}

export function formatTime(
  date: Date,
  options: { timeZone?: string; clock: ClockStyle; language: Language },
): string {
  const { clock, period } = splitTime(date, options);
  return period ? `${clock} ${period}` : clock;
}

/** `H:MM:SS`, never negative. */
export function formatCountdown(milliseconds: number, language: Language): string {
  const total = Math.max(0, Math.ceil(milliseconds / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  return localizeDigits(`${hours}:${pad(minutes)}:${pad(total % 60)}`, language);
}

export function formatGregorian(date: CivilDate, language: Language): string {
  const strings = STRINGS[language];
  const weekday = strings.weekdays[weekdayOf(date)];
  const month = strings.months[date.month - 1];
  const text =
    language === 'ar'
      ? `${weekday}، ${date.day} ${month} ${date.year}`
      : `${weekday}, ${month} ${date.day}, ${date.year}`;
  return localizeDigits(text, language);
}

export function formatHijri(date: HijriDate, language: Language): string {
  const strings = STRINGS[language];
  return localizeDigits(
    `${date.day} ${strings.hijriMonths[date.month - 1]} ${date.year} ${strings.hijriEra}`,
    language,
  );
}
