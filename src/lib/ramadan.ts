import { addDays, civilDateOf, type CivilDate } from './civil-date';
import { RAMADAN, toHijri } from './hijri';
import { computeDay, type CalcSettings, type Place } from './prayer-times';

/** Pages in the Madinah mushaf. */
export const QURAN_PAGES = 604;

export type RamadanStatus =
  | { active: true; year: number; day: number; length: number; start: CivilDate }
  | { active: false; year: number; daysUntil: number; length: number; start: CivilDate };

export function isRamadan(date: CivilDate, offset = 0): boolean {
  return toHijri(date, offset).month === RAMADAN;
}

function lengthFrom(start: CivilDate, offset: number): number {
  let length = 1;
  while (length < 30 && isRamadan(addDays(start, length), offset)) length++;
  return length;
}

/** The current Ramadan, or the next one. Dates follow Umm al-Qura plus the user's day offset. */
export function ramadanStatus(date: CivilDate, offset = 0): RamadanStatus {
  const hijri = toHijri(date, offset);
  if (hijri.month === RAMADAN) {
    const start = addDays(date, 1 - hijri.day);
    return { active: true, year: hijri.year, day: hijri.day, length: lengthFrom(start, offset), start };
  }
  let daysUntil = 1;
  while (daysUntil < 400 && !isRamadan(addDays(date, daysUntil), offset)) daysUntil++;
  const start = addDays(date, daysUntil);
  return { active: false, year: toHijri(start, offset).year, daysUntil, length: lengthFrom(start, offset), start };
}

export type Fasting =
  /** Before dawn: suhoor is open until imsak, and the fast begins at Fajr. */
  | { phase: 'suhoor'; date: CivilDate; imsak: Date; fajr: Date; maghrib: Date }
  /** During the day: waiting for iftar at Maghrib. */
  | { phase: 'fast'; date: CivilDate; imsak: Date; fajr: Date; maghrib: Date };

/** The fast that is under way or coming next. Null when neither today nor tonight leads to one. */
export function getFasting(
  now: Date,
  place: Place,
  calc: CalcSettings,
  imsakMinutes: number,
  offset = 0,
): Fasting | null {
  let date = civilDateOf(now, place.timeZone);
  let day = computeDay(date, place, calc);
  if (now >= day.times.maghrib) {
    date = addDays(date, 1);
    day = computeDay(date, place, calc);
  }
  if (!isRamadan(date, offset)) return null;
  const { fajr, maghrib } = day.times;
  const imsak = new Date(fajr.getTime() - imsakMinutes * 60_000);
  return { phase: now < fajr ? 'suhoor' : 'fast', date, imsak, fajr, maghrib };
}

/** What a fasting person is waiting for right now: imsak, then Fajr, then iftar. */
export function nextFastingEvent(fasting: Fasting, now: Date): { kind: 'imsak' | 'fajr' | 'iftar'; time: Date } {
  if (fasting.phase === 'fast') return { kind: 'iftar', time: fasting.maghrib };
  return now < fasting.imsak ? { kind: 'imsak', time: fasting.imsak } : { kind: 'fajr', time: fasting.fajr };
}

export type KhatmaToday = {
  total: number;
  /** Pages to read today to stay on course. */
  target: number;
  leftToday: number;
  finished: boolean;
};

/** Spreads what was left at the start of today over the days that remain, today included. */
export function khatmaToday(input: { goal: number; read: number; readToday: number; daysLeft: number }): KhatmaToday {
  const total = QURAN_PAGES * input.goal;
  const leftAtDawn = Math.max(0, total - (input.read - input.readToday));
  const target = Math.ceil(leftAtDawn / Math.max(1, input.daysLeft));
  return {
    total,
    target,
    leftToday: Math.max(0, target - input.readToday),
    finished: input.read >= total,
  };
}
