import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { deviceStorage } from './storage';
import type { Language } from '@/i18n/strings';
import type { CustomAdhan } from '@/lib/adhan';
import type { ClockStyle } from '@/lib/format';
import type { JumuahFix } from '@/lib/mosques';
import { DEFAULT_ADHAN_CHOICE, type AlertSettings } from '@/lib/notification-plan';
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
  /** Minutes before Fajr shown as imsak in Ramadan. A precaution: the fast begins at Fajr. */
  imsakMinutes: number;
  /** Adhan recordings added from this phone. */
  customAdhans: CustomAdhan[];
  /** Corrections to which mosques hold Friday prayer. */
  mosqueFixes: JumuahFix[];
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
    sound: 'default',
    ...DEFAULT_ADHAN_CHOICE,
    suhoorMinutes: 0,
    prayers: { fajr: true, sunrise: false, dhuhr: true, asr: true, maghrib: true, isha: true },
    preReminderMinutes: 0,
    azkarReminders: false,
  },
  showIqama: true,
  iqamaMinutes: { fajr: 25, dhuhr: 20, asr: 20, maghrib: 10, isha: 20 },
  azkarScale: 1,
  showTranslation: true,
  showTransliteration: false,
  imsakMinutes: 10,
  customAdhans: [],
  mosqueFixes: [],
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
    {
      name: 'settings',
      version: 1,
      storage: deviceStorage,
      // Alert options added by an update keep their defaults for people with saved settings.
      merge: (saved, current) => {
        const stored = (saved ?? {}) as Partial<Settings>;
        return { ...current, ...stored, alerts: { ...current.alerts, ...stored.alerts } };
      },
    },
  ),
);
