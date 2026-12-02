import { router } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { registerBackgroundRefresh } from '@/lib/background-task';
import { refreshDeviceLocation } from '@/lib/location';
import { rescheduleNotifications } from '@/lib/notifications';
import { useSettings } from '@/store/settings';

const LOCATION_MAX_AGE_MS = 5 * 60_000;

function refreshIfStale() {
  const { location } = useSettings.getState();
  if (location?.source === 'gps' && Date.now() - location.updatedAt > LOCATION_MAX_AGE_MS) {
    void refreshDeviceLocation({ prompt: false });
  }
}

/** Keeps location and scheduled alerts current while the app is used. */
export function useAppSync(): void {
  useEffect(() => {
    refreshIfStale();
    void rescheduleNotifications();
    void registerBackgroundRefresh();

    const appState = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      refreshIfStale();
      void rescheduleNotifications();
    });

    // Reschedule shortly after anything that changes what or when to alert.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unsubscribe = useSettings.subscribe((next, previous) => {
      const changed =
        next.location !== previous.location ||
        next.calc !== previous.calc ||
        next.alerts !== previous.alerts ||
        next.clock !== previous.clock ||
        next.language !== previous.language ||
        next.notificationsEnabled !== previous.notificationsEnabled;
      if (!changed) return;
      clearTimeout(timer);
      timer = setTimeout(() => void rescheduleNotifications(), 600);
    });

    return () => {
      appState.remove();
      unsubscribe();
      clearTimeout(timer);
    };
  }, []);

  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    const url = response?.notification.request.content.data?.url;
    if (typeof url === 'string' && url.startsWith('/azkar/')) {
      router.push(url as `/azkar/${string}`);
      Notifications.clearLastNotificationResponse();
    }
  }, [response]);
}
