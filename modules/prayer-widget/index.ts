import { requireOptionalNativeModule } from 'expo';

type PrayerWidgetModule = {
  /** Saves the coming days (see src/lib/widget-data.ts) and redraws the widgets. */
  setData(json: string): void;
  requestPin(): boolean;
};

/** Null on iOS, on the web and in Expo Go. */
export default requireOptionalNativeModule<PrayerWidgetModule>('PrayerWidget');
