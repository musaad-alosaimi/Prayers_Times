import { isRunningInExpoGo } from 'expo';
import * as Location from 'expo-location';
import { Platform } from 'react-native';

import { nearestCity, type City } from '@/data/cities';
import { STRINGS } from '@/i18n/strings';
import { useSettings, type SavedLocation } from '@/store/settings';

export type RefreshResult = 'ok' | 'denied' | 'unavailable';

const FIX_TIMEOUT_MS = 15_000;
const NEARBY_KM = 40;

function withTimeout<T>(promise: Promise<T>, milliseconds: number): Promise<T> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), milliseconds);
    promise.then(resolve, reject).finally(() => clearTimeout(timer));
  });
}

async function describePlace(latitude: number, longitude: number) {
  const nearby = nearestCity(latitude, longitude);
  const isNearby = nearby.km <= NEARBY_KM;
  try {
    // Uses the operating system's geocoder. Needs a network connection.
    const [address] = await withTimeout(Location.reverseGeocodeAsync({ latitude, longitude }), 6000);
    const label = address?.city || address?.subregion || address?.region;
    if (label) {
      return {
        countryCode: address.isoCountryCode ?? nearby.city.countryCode,
        name: isNearby ? { en: nearby.city.en, ar: nearby.city.ar } : { en: label, ar: label },
      };
    }
  } catch {
    // Offline: fall back to the bundled city list below.
  }
  return {
    countryCode: nearby.km <= 300 ? nearby.city.countryCode : null,
    name: isNearby
      ? { en: nearby.city.en, ar: nearby.city.ar }
      : { en: STRINGS.en.location.myLocation, ar: STRINGS.ar.location.myLocation },
  };
}

/** A recent cached fix is enough for prayer times; otherwise waits for a new one. */
async function readCoordinates(): Promise<{ latitude: number; longitude: number } | null> {
  // Expo Go on Android does not include the newer API, and importing it there throws.
  if (Platform.OS === 'android' && !isRunningInExpoGo()) {
    // This API falls back from Google Play services to Android's own location manager,
    // so phones without Google services (such as recent Huawei models) still get a fix.
    const { Location: DeviceLocation } = require('expo-location/next') as typeof import('expo-location/next');
    const position = await withTimeout(
      DeviceLocation.getPosition({ maxCachedAge: 10 * 60, timeout: FIX_TIMEOUT_MS / 1000 }),
      FIX_TIMEOUT_MS + 5000,
    );
    return position?.coordinates ?? null;
  }
  let position = await Location.getLastKnownPositionAsync({ maxAge: 10 * 60_000, requiredAccuracy: 5000 });
  position ??= await withTimeout(
    Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
    FIX_TIMEOUT_MS,
  ).catch(() => Location.getLastKnownPositionAsync());
  return position?.coords ?? null;
}

/**
 * Reads the device position and saves it.
 * With `prompt: false` it never shows a permission dialog, so it is safe to call on launch.
 */
export async function refreshDeviceLocation({ prompt }: { prompt: boolean }): Promise<RefreshResult> {
  try {
    const permission = prompt
      ? await Location.requestForegroundPermissionsAsync()
      : await Location.getForegroundPermissionsAsync();
    if (!permission.granted) return 'denied';

    const coordinates = await readCoordinates();
    if (!coordinates) return 'unavailable';

    const { latitude, longitude } = coordinates;
    const place = await describePlace(latitude, longitude);
    useSettings.getState().update({
      location: { source: 'gps', latitude, longitude, updatedAt: Date.now(), ...place },
    });
    return 'ok';
  } catch {
    return 'unavailable';
  }
}

export function selectCity(city: City): void {
  const location: SavedLocation = {
    source: 'city',
    latitude: city.latitude,
    longitude: city.longitude,
    countryCode: city.countryCode,
    timeZone: city.timeZone,
    name: { en: city.en, ar: city.ar },
    updatedAt: Date.now(),
  };
  useSettings.getState().update({ location });
}
