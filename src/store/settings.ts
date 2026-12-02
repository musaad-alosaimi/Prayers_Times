import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { deviceStorage } from './storage';
import type { Language } from '@/i18n/strings';
import type { ClockStyle } from '@/lib/format';
import type { AlertSettings } from '@/lib/notification-plan';
import { DEFAULT_CALC, type CalcSettings, type Place, type PrayerKey, type SalahKey } from '@/lib/prayer-times';

export type SavedLocation = Place & {
  source: 'gps' | 'city';
  name: Record<Language, string>;
  updatedAt: number;
};

export type Settings = {
  location: SavedLocation | null;
  language: Language | 'system';
  theme: 'system' | 'light' | 'dark';
  clock: ClockStyle;
  calc: CalcSettings;
  hijriOffset: number;
  notificationsEnabled: boolean;
  alerts: AlertSettings;
  showIqama: boolean;
  iqamaMinutes: Record<SalahKey, number>;
  azkarScale: number;
  showTranslation: boolean;
  showTransliteration: boolean;
};

type Actions = {
  update: (patch: Partial<Settings>) => void;
  updateCalc: (patch: Partial<CalcSettings>) => void;
  updateAlerts: (patch: Partial<AlertSettings>) => void;
  togglePrayerAlert: (key: PrayerKey) => void;
};

export const DEFAULT_SETTINGS: Settings = {
  location: null,
  language: 'system',
  theme: 'system',
  clock: '12',
  calc: DEFAULT_CALC,
  hijriOffset: 0,
  notificationsEnabled: false,
  alerts: {
    prayers: { fajr: true, sunrise: false, dhuhr: true, asr: true, maghrib: true, isha: true },
    preReminderMinutes: 0,
    azkarReminders: false,
  },
  showIqama: true,
  iqamaMinutes: { fajr: 25, dhuhr: 20, asr: 20, maghrib: 10, isha: 20 },
  azkarScale: 1,
  showTranslation: true,
  showTransliteration: false,
};

export const useSettings = create<Settings & Actions>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      update: (patch) => set(patch),
      updateCalc: (patch) => set((state) => ({ calc: { ...state.calc, ...patch } })),
      updateAlerts: (patch) => set((state) => ({ alerts: { ...state.alerts, ...patch } })),
      togglePrayerAlert: (key) =>
        set((state) => ({
          alerts: {
            ...state.alerts,
            prayers: { ...state.alerts.prayers, [key]: !state.alerts.prayers[key] },
          },
        })),
    }),
    { name: 'settings', version: 1, storage: deviceStorage },
  ),
);
