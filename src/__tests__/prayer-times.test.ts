import { CITIES, nearestCity, searchCities } from '@/data/cities';
import { addDays, civilDateOf, getZonedParts, type CivilDate } from '@/lib/civil-date';
import { formatCountdown, formatTime } from '@/lib/format';
import { toHijri } from '@/lib/hijri';
import { methodForCountry } from '@/lib/methods';
import { computeDay, DEFAULT_CALC, getIqama, getMoment, PRAYER_KEYS, type Place } from '@/lib/prayer-times';
import { distanceToKaabaKm, qiblaBearing, shortestTurn } from '@/lib/qibla';

const makkah: Place = { latitude: 21.4225, longitude: 39.8262, countryCode: 'SA', timeZone: 'Asia/Riyadh' };
const riyadh: Place = { latitude: 24.7136, longitude: 46.6753, countryCode: 'SA', timeZone: 'Asia/Riyadh' };
const london: Place = { latitude: 51.5074, longitude: -0.1278, countryCode: 'GB', timeZone: 'Europe/London' };

const clockIn = (date: Date, place: Place) =>
  formatTime(date, { timeZone: place.timeZone, clock: '24', language: 'en' });

const minutesOf = (text: string) => Number(text.slice(0, 2)) * 60 + Number(text.slice(3, 5));

describe('prayer times against reference values from api.aladhan.com', () => {
  const cases: [string, Place, CivilDate, 'auto' | 'MuslimWorldLeague', string[]][] = [
    ['Makkah, December', makkah, { year: 2026, month: 12, day: 2 }, 'auto', ['05:22', '06:42', '12:10', '15:16', '17:38', '19:08']],
    ['Riyadh, June', riyadh, { year: 2026, month: 6, day: 15 }, 'auto', ['03:32', '05:04', '11:54', '15:15', '18:44', '20:14']],
    ['London, December', london, { year: 2026, month: 12, day: 2 }, 'MuslimWorldLeague', ['05:43', '07:45', '11:50', '13:37', '15:54', '17:50']],
    ['Makkah, Ramadan', makkah, { year: 2027, month: 2, day: 20 }, 'auto', ['05:32', '06:48', '12:34', '15:53', '18:21', '20:21']],
  ];

  test.each(cases)('%s', (_name, place, date, method, expected) => {
    const day = computeDay(date, place, { ...DEFAULT_CALC, method });
    PRAYER_KEYS.forEach((key, index) => {
      const difference = Math.abs(minutesOf(clockIn(day.times[key], place)) - minutesOf(expected[index]));
      expect({ key, within2Minutes: difference <= 2, got: clockIn(day.times[key], place) }).toMatchObject({
        within2Minutes: true,
      });
    });
  });

  test('Umm al-Qura Isha is 120 minutes after Maghrib in Ramadan and 90 otherwise', () => {
    const gap = (date: CivilDate) => {
      const { times } = computeDay(date, makkah, DEFAULT_CALC);
      return Math.round((times.isha.getTime() - times.maghrib.getTime()) / 60_000);
    };
    expect(gap({ year: 2027, month: 2, day: 20 })).toBe(120);
    expect(gap({ year: 2026, month: 12, day: 2 })).toBe(90);
  });
});

describe('moment in the prayer cycle', () => {
  const at = (iso: string) => getMoment(new Date(iso), riyadh, DEFAULT_CALC);

  test('after midnight and before Fajr (the old app never left its loading screen here)', () => {
    const moment = at('2026-12-02T01:00:00+03:00');
    expect(moment.current.key).toBe('isha');
    expect(moment.current.date.day).toBe(1);
    expect(moment.next.key).toBe('fajr');
    expect(moment.next.date.day).toBe(2);
  });

  test("after Isha the next prayer is tomorrow's Fajr, with positive time left", () => {
    const now = new Date('2026-12-02T23:00:00+03:00');
    const moment = getMoment(now, riyadh, DEFAULT_CALC);
    expect(moment.next.key).toBe('fajr');
    expect(moment.next.date.day).toBe(3);
    expect(moment.next.time.getTime()).toBeGreaterThan(now.getTime());
  });

  test('progress stays between 0 and 1 through a whole day', () => {
    for (let minute = 0; minute < 24 * 60; minute += 7) {
      const moment = getMoment(new Date(Date.UTC(2026, 11, 2, 0, minute)), riyadh, DEFAULT_CALC);
      expect(moment.progress).toBeGreaterThanOrEqual(0);
      expect(moment.progress).toBeLessThanOrEqual(1);
    }
  });

  test('iqama counts down only between adhan and iqama', () => {
    const minutes = { fajr: 25, dhuhr: 20, asr: 20, maghrib: 10, isha: 20 };
    const { times, date } = computeDay({ year: 2026, month: 12, day: 2 }, riyadh, DEFAULT_CALC);
    const current = { key: 'dhuhr' as const, time: times.dhuhr, date };
    const after = (count: number) => new Date(times.dhuhr.getTime() + count * 60_000);
    expect(getIqama(after(5), current, minutes)?.time).toEqual(after(20));
    expect(getIqama(after(21), current, minutes)).toBeNull();
    expect(getIqama(after(1), { ...current, key: 'sunrise' }, minutes)).toBeNull();
  });

  test('stays valid inside the Arctic circle', () => {
    const tromso: Place = { latitude: 69.6492, longitude: 18.9553, timeZone: 'Europe/Oslo' };
    for (const month of [6, 12]) {
      const { times } = computeDay({ year: 2026, month, day: 21 }, tromso, DEFAULT_CALC);
      for (const key of PRAYER_KEYS) expect(Number.isNaN(times[key].getTime())).toBe(false);
    }
  });
});

describe('formatting and calendars', () => {
  const zone = { timeZone: 'Asia/Riyadh' };

  test('pads minutes and shows midnight as 12', () => {
    const options = { ...zone, clock: '12' as const, language: 'en' as const };
    expect(formatTime(new Date('2026-12-02T05:03:00+03:00'), options)).toBe('5:03 AM');
    expect(formatTime(new Date('2026-12-02T00:05:00+03:00'), options)).toBe('12:05 AM');
    expect(formatTime(new Date('2026-12-02T12:00:00+03:00'), options)).toBe('12:00 PM');
  });

  test('uses Arabic digits in Arabic', () => {
    expect(formatTime(new Date('2026-12-02T17:09:00+03:00'), { ...zone, clock: '12', language: 'ar' })).toBe('٥:٠٩ م');
  });

  test('countdown never shows 60 minutes or goes negative', () => {
    expect(formatCountdown(3_599_001, 'en')).toBe('1:00:00');
    expect(formatCountdown(-5000, 'en')).toBe('0:00:00');
  });

  test('reads wall-clock parts in the chosen zone', () => {
    const instant = new Date('2026-12-02T22:30:00Z');
    expect(getZonedParts(instant, 'Asia/Riyadh')).toMatchObject({ day: 3, hour: 1, minute: 30 });
    expect(civilDateOf(instant, 'America/New_York')).toEqual({ year: 2026, month: 12, day: 2 });
  });

  test('Hijri dates agree with the engine Umm al-Qura calendar from 2024 to 2028', () => {
    const reference = new Intl.DateTimeFormat('en-US-u-ca-islamic-umalqura', {
      timeZone: 'UTC',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
    });
    const mismatches: string[] = [];
    for (let date: CivilDate = { year: 2024, month: 1, day: 1 }; date.year < 2029; date = addDays(date, 1)) {
      const parts = reference.formatToParts(new Date(Date.UTC(date.year, date.month - 1, date.day, 12)));
      const value = (type: string) => parseInt(parts.find((part) => part.type === type)!.value, 10);
      const ours = toHijri(date);
      if (ours.day !== value('day') || ours.month !== value('month')) {
        mismatches.push(`${date.year}-${date.month}-${date.day}`);
      }
    }
    expect(mismatches).toEqual([]);
  });

  // From 2029 some ICU builds differ by a day. These match api.aladhan.com (Saudi method).
  test('later Hijri dates match the published Saudi calendar', () => {
    expect(toHijri({ year: 2030, month: 3, day: 15 })).toEqual({ year: 1451, month: 11, day: 11 });
    expect(toHijri({ year: 2032, month: 5, day: 15 })).toEqual({ year: 1454, month: 2, day: 6 });
  });
});

describe('places', () => {
  test('every listed city has a usable time zone', () => {
    for (const city of CITIES) {
      expect(() => getZonedParts(new Date(), city.timeZone)).not.toThrow();
    }
  });

  test('finds cities by either language, ignoring hamza', () => {
    expect(searchCities('ابها')[0].en).toBe('Abha');
    expect(searchCities('riyad')[0].en).toBe('Riyadh');
    expect(searchCities('zzzz')).toEqual([]);
  });

  test('finds the nearest city', () => {
    expect(nearestCity(24.75, 46.7).city.en).toBe('Riyadh');
  });

  test('picks a method for the country', () => {
    expect(methodForCountry('SA')).toBe('UmmAlQura');
    expect(methodForCountry('eg')).toBe('Egyptian');
    expect(methodForCountry(undefined)).toBe('MuslimWorldLeague');
  });

  test('Qibla bearing and distance', () => {
    expect(qiblaBearing(riyadh.latitude, riyadh.longitude)).toBeCloseTo(244, 0);
    expect(distanceToKaabaKm(riyadh.latitude, riyadh.longitude)).toBeGreaterThan(780);
    expect(distanceToKaabaKm(riyadh.latitude, riyadh.longitude)).toBeLessThan(810);
    expect(shortestTurn(350, 10)).toBe(20);
    expect(shortestTurn(10, 350)).toBe(-20);
  });
});
