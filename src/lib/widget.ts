import { buildWidgetData } from './widget-data';
import { currentLanguage } from '@/i18n/language';
import { useSettings } from '@/store/settings';
import PrayerWidget from '../../modules/prayer-widget';

/** The widget exists in Android builds only: not on iOS and not in Expo Go. */
export const hasWidget = PrayerWidget !== null;

/** Hands the coming days to the home screen widget. */
export function syncWidget(): void {
  if (!PrayerWidget) return;
  const settings = useSettings.getState();
  if (!settings.location) return;
  try {
    PrayerWidget.setData(
      JSON.stringify(
        buildWidgetData({
          now: new Date(),
          place: settings.location,
          calc: settings.calc,
          language: currentLanguage(),
          clock: settings.clock,
          hijriOffset: settings.hijriOffset,
        }),
      ),
    );
  } catch (error) {
    console.warn('Could not update the widget', error);
  }
}

/** Asks the launcher to add the widget. False when the launcher does not support asking. */
export function requestAddWidget(): boolean {
  syncWidget();
  return PrayerWidget?.requestPin() ?? false;
}
