import { AZKAR, CATEGORY_IDS } from '@/data/azkar';
import { buildNotificationPlan, MAX_PENDING, type AlertSettings } from '@/lib/notification-plan';
import { DEFAULT_CALC, type Place } from '@/lib/prayer-times';

const riyadh: Place = { latitude: 24.7136, longitude: 46.6753, countryCode: 'SA', timeZone: 'Asia/Riyadh' };
const alerts: AlertSettings = {
  sound: 'default',
  adhanId: 'haram',
  fajrAdhanId: 'same',
  suhoorMinutes: 0,
  prayers: { fajr: true, sunrise: false, dhuhr: true, asr: true, maghrib: true, isha: true },
  preReminderMinutes: 0,
  azkarReminders: false,
};
const now = new Date('2026-12-02T10:00:00+03:00');

const plan = (overrides: Partial<AlertSettings> = {}) =>
  buildNotificationPlan({ now, place: riyadh, calc: DEFAULT_CALC, alerts: { ...alerts, ...overrides }, language: 'en', clock: '12' });

describe('notification plan', () => {
  test('fills the iOS budget with future, ordered, unique alerts', () => {
    const entries = plan();
    expect(entries).toHaveLength(MAX_PENDING);
    expect(new Set(entries.map((entry) => entry.id)).size).toBe(entries.length);
    entries.forEach((entry, index) => {
      expect(entry.date.getTime()).toBeGreaterThan(now.getTime());
      if (index > 0) expect(entry.date.getTime()).toBeGreaterThanOrEqual(entries[index - 1].date.getTime());
    });
    expect(entries[0].id).toBe('prayer-dhuhr-2026-12-02');
  });

  test('stays inside the budget with every option on', () => {
    const entries = plan({
      prayers: { fajr: true, sunrise: true, dhuhr: true, asr: true, maghrib: true, isha: true },
      preReminderMinutes: 10,
      azkarReminders: true,
    });
    expect(entries).toHaveLength(MAX_PENDING);
    expect(entries.some((entry) => entry.id.startsWith('before-'))).toBe(true);
    expect(entries.some((entry) => entry.url === '/azkar/morning')).toBe(true);
    expect(entries.some((entry) => entry.id.startsWith('before-sunrise'))).toBe(false);
  });

  test('skips switched-off prayers', () => {
    expect(plan().some((entry) => entry.id.includes('sunrise'))).toBe(false);
  });

  test('is empty when nothing is selected', () => {
    expect(plan({ prayers: { fajr: false, sunrise: false, dhuhr: false, asr: false, maghrib: false, isha: false } })).toEqual([]);
  });
});

describe('azkar data', () => {
  const withoutMarks = (text: string) => text.replace(/[ً-ٰٟ]/g, '').replace(/[أإآ]/g, 'ا');

  test('every category has unique, complete entries', () => {
    for (const category of CATEGORY_IDS) {
      const items = AZKAR[category];
      expect(items.length).toBeGreaterThan(0);
      expect(new Set(items.map((item) => item.id)).size).toBe(items.length);
      for (const item of items) {
        expect(item.ar.trim()).not.toBe('');
        expect(item.count).toBeGreaterThanOrEqual(1);
        expect(item.en?.trim()).toBeTruthy();
      }
    }
  });

  test('morning and evening wording is not mixed up', () => {
    const openings = (category: 'morning' | 'evening') => AZKAR[category].map((item) => withoutMarks(item.ar).slice(0, 8));
    expect(openings('morning').some((text) => text.startsWith('امسينا'))).toBe(false);
    expect(openings('evening').some((text) => text.startsWith('اصبحنا'))).toBe(false);
    expect(openings('morning').some((text) => text.startsWith('اصبحنا'))).toBe(true);
    expect(openings('evening').some((text) => text.startsWith('امسينا'))).toBe(true);
  });
});
