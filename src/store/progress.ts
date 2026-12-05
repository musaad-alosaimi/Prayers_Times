import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { deviceStorage } from './storage';

type AzkarProgress = {
  /** Calendar day the counts belong to. Counts start over on a new day. */
  day: string;
  /** Keyed by `category/itemId`. */
  counts: Record<string, number>;
};

type Tasbih = {
  phrase: number;
  /** 0 means no target. */
  target: number;
  count: number;
  day: string;
  today: number;
};

type Khatma = {
  /** Hijri year of the Ramadan the pages belong to. Reading starts over each Ramadan. */
  year: number;
  /** Complete readings aimed for. */
  goal: number;
  read: number;
  day: string;
  today: number;
};

type ProgressState = {
  azkar: AzkarProgress;
  tasbih: Tasbih;
  khatma: Khatma;
  setKhatmaGoal: (goal: number) => void;
  readPages: (year: number, day: string, pages: number, total: number) => void;
  countZikr: (day: string, key: string, max: number) => void;
  resetCategory: (category: string) => void;
  countTasbih: (day: string) => void;
  setTasbih: (patch: Partial<Pick<Tasbih, 'phrase' | 'target' | 'count'>>) => void;
};

export const useProgress = create<ProgressState>()(
  persist(
    (set) => ({
      azkar: { day: '', counts: {} },
      tasbih: { phrase: 0, target: 33, count: 0, day: '', today: 0 },
      khatma: { year: 0, goal: 1, read: 0, day: '', today: 0 },
      setKhatmaGoal: (goal) => set((state) => ({ khatma: { ...state.khatma, goal } })),
      readPages: (year, day, pages, total) =>
        set((state) => {
          const { khatma } = state;
          const read = khatma.year === year ? khatma.read : 0;
          const today = khatma.year === year && khatma.day === day ? khatma.today : 0;
          const next = Math.min(total, Math.max(0, read + pages));
          return { khatma: { ...khatma, year, day, read: next, today: Math.max(0, today + next - read) } };
        }),
      countZikr: (day, key, max) =>
        set((state) => {
          const counts = state.azkar.day === day ? state.azkar.counts : {};
          const next = Math.min(max, (counts[key] ?? 0) + 1);
          return { azkar: { day, counts: { ...counts, [key]: next } } };
        }),
      resetCategory: (category) =>
        set((state) => ({
          azkar: {
            day: state.azkar.day,
            counts: Object.fromEntries(
              Object.entries(state.azkar.counts).filter(([key]) => !key.startsWith(`${category}/`)),
            ),
          },
        })),
      countTasbih: (day) =>
        set((state) => ({
          tasbih: {
            ...state.tasbih,
            count: state.tasbih.count + 1,
            day,
            today: (state.tasbih.day === day ? state.tasbih.today : 0) + 1,
          },
        })),
      setTasbih: (patch) => set((state) => ({ tasbih: { ...state.tasbih, ...patch } })),
    }),
    { name: 'progress', version: 1, storage: deviceStorage },
  ),
);
