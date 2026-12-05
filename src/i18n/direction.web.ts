import type { Language } from './strings';

/** In a browser the page direction can change straight away, with no reload. */
export async function syncLayoutDirection(language: Language): Promise<void> {
  document.documentElement.lang = language;
  document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
}
