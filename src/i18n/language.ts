import { getLocales } from 'expo-localization';

import { STRINGS, type Language, type Strings } from './strings';
import { useSettings } from '@/store/settings';

export function resolveLanguage(choice: Language | 'system'): Language {
  if (choice !== 'system') return choice;
  return getLocales()[0]?.languageCode === 'ar' ? 'ar' : 'en';
}

export function currentLanguage(): Language {
  return resolveLanguage(useSettings.getState().language);
}

export function useLanguage(): { language: Language; t: Strings; isRTL: boolean; direction: 'rtl' | 'ltr' } {
  const language = resolveLanguage(useSettings((state) => state.language));
  const isRTL = language === 'ar';
  return { language, t: STRINGS[language], isRTL, direction: isRTL ? 'rtl' : 'ltr' };
}
