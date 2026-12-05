/// <reference types="node" />
import { existsSync } from 'node:fs';
import { join } from 'node:path';

import { nearestCity } from '@/data/cities';
import { choosePlaceName } from '@/lib/place-name';
import { adhanOptions, BUNDLED_ADHANS, DEFAULT_ADHAN, DEFAULT_FAJR_ADHAN, findAdhan, RETIRED_CHANNELS } from '@/lib/adhan';
import { directionsUrl, isJumuahName, loadMosques, nearestMosques, withFix, type JumuahFix } from '@/lib/mosques';
import { buildNotificationPlan, type AlertSettings } from '@/lib/notification-plan';
import { isCompassReliable } from '@/lib/qibla';
import { DEFAULT_CALC, type Place } from '@/lib/prayer-times';
import { getFasting, khatmaToday, nextFastingEvent, ramadanStatus } from '@/lib/ramadan';
import { buildWidgetData, WIDGET_DAYS } from '@/lib/widget-data';

const rasTanura: Place = { latitude: 26.7074, longitude: 50.0674, countryCode: 'SA', timeZone: 'Asia/Riyadh' };
const at = (iso: string) => new Date(`${iso}+03:00`);

// Umm al-Qura: Ramadan 1448 runs from 8 February to 8 March 2027.
describe('ramadan', () => {
  test('counts down to the first day', () => {
    const status = ramadanStatus({ year: 2026, month: 12, day: 4 });
    expect(status).toMatchObject({ active: false, year: 1448, daysUntil: 66, start: { year: 2027, month: 2, day: 8 } });
  });

  test('numbers the days and knows the length of the month', () => {
    expect(ramadanStatus({ year: 2027, month: 2, day: 8 })).toMatchObject({ active: true, day: 1, length: 29 });
    expect(ramadanStatus({ year: 2027, month: 3, day: 8 })).toMatchObject({ active: true, day: 29, length: 29 });
    expect(ramadanStatus({ year: 2027, month: 3, day: 9 }).active).toBe(false);
  });

  test('follows the day adjustment', () => {
    expect(ramadanStatus({ year: 2027, month: 2, day: 7 }, 1)).toMatchObject({ active: true, day: 1 });
  });

  const fasting = (iso: string) => getFasting(at(iso), rasTanura, DEFAULT_CALC, 10);

  test('moves from suhoor to the fast and on to the next night', () => {
    expect(fasting('2027-02-07T12:00:00')).toBeNull();
    expect(fasting('2027-02-07T21:00:00')).toMatchObject({ phase: 'suhoor', date: { day: 8 } });
    expect(fasting('2027-02-10T03:00:00')).toMatchObject({ phase: 'suhoor', date: { day: 10 } });
    expect(fasting('2027-02-10T12:00:00')).toMatchObject({ phase: 'fast', date: { day: 10 } });
    expect(fasting('2027-02-10T20:00:00')).toMatchObject({ phase: 'suhoor', date: { day: 11 } });
    // After the last iftar there is nothing left to count down to.
    expect(fasting('2027-03-08T20:00:00')).toBeNull();
  });

  test('waits for imsak, then Fajr, then iftar', () => {
    const day = fasting('2027-02-10T03:00:00')!;
    expect(nextFastingEvent(day, new Date(day.imsak.getTime() - 1000)).kind).toBe('imsak');
    expect(nextFastingEvent(day, day.imsak)).toEqual({ kind: 'fajr', time: day.fajr });
    const noon = at('2027-02-10T12:00:00');
    expect(nextFastingEvent(fasting('2027-02-10T12:00:00')!, noon)).toEqual({ kind: 'iftar', time: day.maghrib });
  });

  test('puts imsak before Fajr', () => {
    const value = fasting('2027-02-10T03:00:00')!;
    expect(value.fajr.getTime() - value.imsak.getTime()).toBe(10 * 60_000);
  });

  test('shares the remaining pages over the remaining days', () => {
    expect(khatmaToday({ goal: 1, read: 0, readToday: 0, daysLeft: 30 })).toMatchObject({ target: 21, leftToday: 21 });
    // Reading during the day does not move that day's target.
    expect(khatmaToday({ goal: 1, read: 10, readToday: 10, daysLeft: 30 })).toMatchObject({ target: 21, leftToday: 11 });
    expect(khatmaToday({ goal: 2, read: 1208, readToday: 5, daysLeft: 1 })).toMatchObject({ finished: true, leftToday: 0 });
  });
});

describe('ramadan alerts and adhan', () => {
  const alerts: AlertSettings = {
    sound: 'adhan',
    adhanId: 'haram',
    fajrAdhanId: 'same',
    suhoorMinutes: 45,
    prayers: { fajr: true, sunrise: true, dhuhr: true, asr: true, maghrib: true, isha: true },
    preReminderMinutes: 0,
    azkarReminders: false,
  };
  const plan = (iso: string, overrides: Partial<AlertSettings> = {}) =>
    buildNotificationPlan({ now: at(iso), place: rasTanura, calc: DEFAULT_CALC, alerts: { ...alerts, ...overrides }, language: 'en', clock: '12' });

  test('plays the adhan for prayers but not for sunrise or suhoor', () => {
    const entries = plan('2027-02-10T00:00:00');
    expect(entries.find((entry) => entry.id.startsWith('prayer-fajr'))?.channel).toBe('adhan');
    expect(entries.find((entry) => entry.id.startsWith('prayer-sunrise'))?.channel).toBe('prayers');
    expect(entries.find((entry) => entry.id.startsWith('suhoor-'))?.channel).toBe('prayers');
    expect(plan('2027-02-10T00:00:00', { sound: 'default' }).every((entry) => entry.channel === 'prayers')).toBe(true);
  });

  test('wakes for suhoor only in Ramadan', () => {
    const entries = plan('2027-02-05T00:00:00');
    expect(entries.find((entry) => entry.id.startsWith('suhoor-'))?.id).toBe('suhoor-2027-02-08');
    expect(plan('2026-12-04T00:00:00').some((entry) => entry.id.startsWith('suhoor-'))).toBe(false);
  });
});

describe('mosques', () => {
  test('reads a Jumuah mosque from its name, not a university', () => {
    expect(isJumuahName('جامع الصحابة', '')).toBe(true);
    expect(isJumuahName('الجامع الكبير', '')).toBe(true);
    expect(isJumuahName('', 'Al-Rahmah Grand Mosque')).toBe(true);
    expect(isJumuahName('مسجد حي الجامعة', '')).toBe(false);
    expect(isJumuahName('مسجد النووي', 'Al-Nawawi Mosque')).toBe(false);
    expect(isJumuahName('', 'Masjid Ali Jamil')).toBe(false);
  });

  test('lists the nearest saved mosques in order', () => {
    expect(loadMosques().mosques.length).toBeGreaterThan(10_000);
    const found = nearestMosques(rasTanura, { limit: 20, maxKm: 30 });
    expect(found).toHaveLength(20);
    expect(found[0].km).toBeLessThan(1);
    found.slice(1).forEach((mosque, index) => expect(mosque.km).toBeGreaterThanOrEqual(found[index].km));
    expect(nearestMosques(rasTanura, { limit: 20, maxKm: 30, jumuahOnly: true }).every((m) => m.jumuah)).toBe(true);
  });

  test('finds nothing far from the covered country', () => {
    expect(nearestMosques({ latitude: 51.5, longitude: -0.12 }, { limit: 5, maxKm: 30 })).toEqual([]);
  });

  test('builds a directions link', () => {
    expect(directionsUrl({ latitude: 26.7, longitude: 50.06 })).toBe('https://www.google.com/maps/dir/?api=1&destination=26.7,50.06');
  });
});

describe('widget data', () => {
  const place = { ...rasTanura, name: { en: 'Ras Tanura', ar: 'رأس تنورة' } };
  const data = (language: 'en' | 'ar') =>
    buildWidgetData({ now: at('2026-12-04T10:00:00'), place, calc: DEFAULT_CALC, language, clock: '12', hijriOffset: 0 });

  test('carries a month of ordered prayers', () => {
    const value = data('en');
    expect(value.days).toHaveLength(WIDGET_DAYS + 1);
    const times = value.days.flatMap((day) => day.prayers.map((prayer) => prayer.at));
    expect(times).toEqual([...times].sort((a, b) => a - b));
    // 4 December 2026 is a Friday.
    expect(value.days[1].prayers.map((prayer) => prayer.name)).toEqual(['Fajr', 'Jumuʿah', 'Asr', 'Maghrib', 'Isha']);
    expect(value.days[1].prayers[0].time).toBe('4:49');
  });

  test('is translated and right to left in Arabic', () => {
    const value = data('ar');
    expect(value).toMatchObject({ rtl: true, place: 'رأس تنورة' });
    expect(value.days[1].prayers[0].time).toBe('٤:٤٩');
  });
});

describe('place names', () => {
  const name = (latitude: number, longitude: number, label: string | null) =>
    choosePlaceName(nearestCity(latitude, longitude), label)?.ar ?? null;

  test('calls Ras Tanura by its own name, not Qatif', () => {
    expect(name(26.7074, 50.0674, 'القطيف')).toBe('رأس تنورة');
    expect(name(26.708, 50.093, null)).toBe('رأس تنورة');
  });

  test('keeps the name of an unlisted town next to a listed city', () => {
    // About 20 km north of the centre of Riyadh.
    expect(name(24.9, 46.67, 'بلدة أخرى')).toBe('بلدة أخرى');
    expect(name(24.9, 46.67, null)).toBeNull();
  });

  test('uses the listed name in the outskirts when the address lookup agrees', () => {
    expect(choosePlaceName(nearestCity(24.9, 46.67), 'Riyadh')).toEqual({ en: 'Riyadh', ar: 'الرياض' });
  });
});

describe('choice of adhan', () => {
  const custom = [{ id: 'custom-1', name: 'My recording', uri: 'content://media/1' }];

  test('every bundled recording has its file and its own channel', () => {
    const plugins = require('../../app.json').expo.plugins as unknown[];
    const [, options] = plugins.find((entry) => Array.isArray(entry) && entry[0] === 'expo-notifications') as [
      string,
      { sounds: string[] },
    ];
    for (const adhan of BUNDLED_ADHANS) {
      expect(options.sounds).toContain(`./assets/sounds/${adhan.file}`);
      expect(existsSync(join(__dirname, '../../assets/sounds', adhan.file as string))).toBe(true);
      expect(RETIRED_CHANNELS).not.toContain(adhan.channelId);
    }
    expect(new Set(BUNDLED_ADHANS.map((adhan) => adhan.channelId)).size).toBe(BUNDLED_ADHANS.length);
  });

  test('offers the Fajr wording for Fajr only', () => {
    expect(findAdhan(DEFAULT_ADHAN).fajr).toBe(false);
    expect(findAdhan(DEFAULT_FAJR_ADHAN).fajr).toBe(true);
    expect(adhanOptions(false, custom).every((adhan) => !adhan.fajr)).toBe(true);
    expect(adhanOptions(true, custom).map((adhan) => adhan.id)).toEqual([DEFAULT_FAJR_ADHAN, 'fajr-haram', 'custom-1']);
  });

  test('finds an added recording and falls back when it is gone', () => {
    expect(findAdhan('custom-1', custom)).toMatchObject({ sound: 'content://media/1', file: null });
    expect(findAdhan('custom-1', []).id).toBe(DEFAULT_ADHAN);
  });

  test('can use another recording at Fajr', () => {
    const plan = buildNotificationPlan({
      now: at('2026-12-04T00:00:00'),
      place: rasTanura,
      calc: DEFAULT_CALC,
      language: 'en',
      clock: '12',
      alerts: {
        sound: 'adhan',
        adhanId: 'dosari',
        fajrAdhanId: DEFAULT_FAJR_ADHAN,
        suhoorMinutes: 0,
        preReminderMinutes: 0,
        azkarReminders: false,
        prayers: { fajr: true, sunrise: true, dhuhr: true, asr: true, maghrib: true, isha: true },
      },
    });
    const first = (key: string) => plan.find((entry) => entry.id.startsWith(`prayer-${key}-`));
    expect(first('fajr')).toMatchObject({ channel: 'adhan', adhanId: DEFAULT_FAJR_ADHAN });
    expect(first('isha')).toMatchObject({ channel: 'adhan', adhanId: 'dosari' });
    expect(first('sunrise')?.adhanId).toBeUndefined();
  });
});

describe('mosque corrections', () => {
  const mosque = { id: 0, latitude: 26.7, longitude: 50.06, name: 'مسجد', nameEn: '', jumuah: false };
  const search = (fixes: JumuahFix[], jumuahOnly = false) =>
    nearestMosques(mosque, { limit: 5, maxKm: 5, mosques: [mosque], fixes, jumuahOnly });

  test('a correction changes the label and the Jumu’ah list', () => {
    expect(search([], true)).toHaveLength(0);
    const fixes = withFix([], mosque, true);
    expect(search(fixes, true)[0]).toMatchObject({ jumuah: true, corrected: true });
    expect(withFix(fixes, mosque, null)).toEqual([]);
  });

  test('a correction replaces the earlier one for the same spot', () => {
    const fixes = withFix(withFix([], mosque, true), { latitude: 26.70005, longitude: 50.06 }, false);
    expect(fixes).toHaveLength(1);
    expect(search(fixes)[0].jumuah).toBe(false);
  });

  test('labels the Jumu’ah mosques of Ras Tanura', () => {
    const near = nearestMosques({ latitude: 26.6998, longitude: 50.04384 }, { limit: 1, maxKm: 1 });
    expect(near[0]).toMatchObject({ name: 'جامع مصعب بن عمير', jumuah: true });
  });

  test('reads a name typed with stretching or vowel marks', () => {
    expect(isJumuahName('جـامع التقوى', '')).toBe(true);
    expect(isJumuahName('جَامِع التقوى', '')).toBe(true);
  });
});

describe('compass accuracy', () => {
  test('only medium and high accuracy can confirm the Qibla', () => {
    expect([0, 1, 2, 3].map(isCompassReliable)).toEqual([false, false, true, true]);
  });
});
