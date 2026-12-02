import data from './azkar.json';
import type { Language } from '@/i18n/strings';

export type Zikr = {
  id: string;
  ar: string;
  /** How many times it is repeated. */
  count: number;
  en?: string;
  translit?: string;
  note?: Record<Language, string>;
  source?: Partial<Record<Language, string>>;
  virtue?: Partial<Record<Language, string>>;
  /** Surah and verse reference for Quran passages. */
  quran?: string;
};

export const CATEGORY_IDS = [
  'morning',
  'evening',
  'afterPrayer',
  'sleep',
  'waking',
  'home',
  'mosque',
] as const;

export type CategoryId = (typeof CATEGORY_IDS)[number];

export const AZKAR = data as Record<CategoryId, Zikr[]>;

export function isCategoryId(value: unknown): value is CategoryId {
  return CATEGORY_IDS.includes(value as CategoryId);
}
