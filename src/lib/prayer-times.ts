import {
  CalculationMethod,
  Coordinates,
  HighLatitudeRule,
  Madhab,
  PolarCircleResolution,
  PrayerTimes,
  SunnahTimes,
} from 'adhan';

import { addDays, civilDateOf, toDeviceDate, type CivilDate } from './civil-date';
import { RAMADAN, toHijri } from './hijri';
import { resolveMethod, type MethodChoice } from './methods';

export const PRAYER_KEYS = ['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;
export type PrayerKey = (typeof PRAYER_KEYS)[number];

/** The five obligatory prayers. Sunrise is shown but is not a prayer. */
export const SALAH_KEYS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;
export type SalahKey = (typeof SALAH_KEYS)[number];

export function isSalah(key: PrayerKey): key is SalahKey {
  return key !== 'sunrise';
}

export type MadhabChoice = 'shafi' | 'hanafi';
export type HighLatitudeChoice = 'auto' | 'middle' | 'seventh' | 'twilight';

export type CalcSettings = {
  method: MethodChoice;
  madhab: MadhabChoice;
  highLatitude: HighLatitudeChoice;
  /** Manual correction per time, in minutes. */
  adjustments: Record<PrayerKey, number>;
};

export type Place = {
  latitude: number;
  longitude: number;
  countryCode?: string | null;
  /** IANA zone. Omit to use the device zone. */
  timeZone?: string;
};

export type DayTimes = {
  date: CivilDate;
  times: Record<PrayerKey, Date>;
  middleOfNight: Date;
  lastThird: Date;
};

export type PrayerEvent = { key: PrayerKey; time: Date; date: CivilDate };

export type Moment = {
  today: DayTimes;
  current: PrayerEvent;
  next: PrayerEvent;
  /** Share of the current interval that has passed, 0 to 1. */
  progress: number;
};

const NO_ADJUSTMENTS: Record<PrayerKey, number> = {
  fajr: 0,
  sunrise: 0,
  dhuhr: 0,
  asr: 0,
  maghrib: 0,
  isha: 0,
};

export const DEFAULT_CALC: CalcSettings = {
  method: 'auto',
  madhab: 'shafi',
  highLatitude: 'auto',
  adjustments: NO_ADJUSTMENTS,
};

function buildParameters(date: CivilDate, place: Place, calc: CalcSettings) {
  const methodId = resolveMethod(calc.method, place.countryCode);
  const params = CalculationMethod[methodId]();
  const coordinates = new Coordinates(place.latitude, place.longitude);

  params.madhab = calc.madhab === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  params.highLatitudeRule = {
    auto: HighLatitudeRule.recommended(coordinates),
    middle: HighLatitudeRule.MiddleOfTheNight,
    seventh: HighLatitudeRule.SeventhOfTheNight,
    twilight: HighLatitudeRule.TwilightAngle,
  }[calc.highLatitude];
  params.polarCircleResolution = PolarCircleResolution.AqrabBalad;
  params.adjustments = { ...NO_ADJUSTMENTS, ...calc.adjustments };

  // Umm al-Qura moves Isha from 90 to 120 minutes after Maghrib during Ramadan.
  if (methodId === 'UmmAlQura' && toHijri(date).month === RAMADAN) {
    params.adjustments.isha += 30;
  }

  return { params, coordinates };
}

export function computeDay(date: CivilDate, place: Place, calc: CalcSettings): DayTimes {
  const { params, coordinates } = buildParameters(date, place, calc);
  const result = new PrayerTimes(coordinates, toDeviceDate(date), params);
  const sunnah = new SunnahTimes(result);
  return {
    date,
    times: {
      fajr: result.fajr,
      sunrise: result.sunrise,
      dhuhr: result.dhuhr,
      asr: result.asr,
      maghrib: result.maghrib,
      isha: result.isha,
    },
    middleOfNight: sunnah.middleOfTheNight,
    lastThird: sunnah.lastThirdOfTheNight,
  };
}

function eventsOf(day: DayTimes): PrayerEvent[] {
  return PRAYER_KEYS.map((key) => ({ key, time: day.times[key], date: day.date }));
}

/**
 * Where `now` sits in the prayer cycle. Yesterday and tomorrow are included so the
 * hours before Fajr and after Isha resolve to real events.
 */
export function getMoment(now: Date, place: Place, calc: CalcSettings): Moment {
  const date = civilDateOf(now, place.timeZone);
  const today = computeDay(date, place, calc);
  const events = [
    ...eventsOf(computeDay(addDays(date, -1), place, calc)),
    ...eventsOf(today),
    ...eventsOf(computeDay(addDays(date, 1), place, calc)),
    ...eventsOf(computeDay(addDays(date, 2), place, calc)),
  ].sort((a, b) => a.time.getTime() - b.time.getTime());

  const index = Math.max(
    1,
    events.findIndex((event) => event.time.getTime() > now.getTime()),
  );
  const current = events[index - 1];
  const next = events[index];
  const span = next.time.getTime() - current.time.getTime();
  const progress = span > 0 ? (now.getTime() - current.time.getTime()) / span : 0;

  return { today, current, next, progress: Math.min(1, Math.max(0, progress)) };
}

export type IqamaState = { key: SalahKey; time: Date } | null;

/** The pending iqama, if the current prayer's adhan has passed but its iqama has not. */
export function getIqama(now: Date, current: PrayerEvent, minutes: Record<SalahKey, number>): IqamaState {
  if (!isSalah(current.key)) return null;
  const time = new Date(current.time.getTime() + minutes[current.key] * 60_000);
  return now < time && now >= current.time ? { key: current.key, time } : null;
}
