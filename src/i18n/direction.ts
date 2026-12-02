import { reloadAppAsync } from 'expo';
import Storage from 'expo-sqlite/kv-store';
import { I18nManager } from 'react-native';

import type { Language } from './strings';

const ATTEMPT_KEY = 'direction-reload';

/**
 * Native layout direction only changes after a reload. Reloads at most once per
 * requested direction, so a platform that ignores the request cannot loop.
 */
export async function syncLayoutDirection(language: Language): Promise<void> {
  const wantsRTL = language === 'ar';
  I18nManager.allowRTL(wantsRTL);
  I18nManager.forceRTL(wantsRTL);

  if (I18nManager.isRTL === wantsRTL) {
    Storage.removeItemSync(ATTEMPT_KEY);
    return;
  }
  const target = wantsRTL ? 'rtl' : 'ltr';
  if (Storage.getItemSync(ATTEMPT_KEY) === target) return;
  Storage.setItemSync(ATTEMPT_KEY, target);
  await reloadAppAsync();
}
