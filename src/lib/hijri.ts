import umalqura from '@umalqura/core';

import { addDays, toDeviceDate, type CivilDate } from './civil-date';

export type HijriDate = { year: number; month: number; day: number };

export const RAMADAN = 9;

/**
 * Converts to the Umm al-Qura calendar used officially in Saudi Arabia.
 * `offset` shifts by whole days for countries that follow local moon sighting.
 */
export function toHijri(date: CivilDate, offset = 0): HijriDate {
  const result = umalqura(toDeviceDate(addDays(date, offset)));
  return { year: result.hy, month: result.hm, day: result.hd };
}
