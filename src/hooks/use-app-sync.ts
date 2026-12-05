import { router } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

import { registerBackgroundRefresh } from '@/lib/background-task';
import { refreshDeviceLocation } from '@/lib/location';
import { rescheduleNotifications } from '@/lib/notifications';
import { syncWidget } from '@/lib/widget';
import { useSettings } from '@/store/settings';

const LOCATION_MAX_AGE_MS = 5 * 60_000;

// Browsers have no tapped-notification history, and asking for it throws there.
const useNotificationResponse = Platform.OS === 'web' ? () => null : Notifications.useLastNotificationResponse;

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
    syncWidget();
    void registerBackgroundRefresh();

    const appState = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      refreshIfStale();
      void rescheduleNotifications();
      syncWidget();
    });

    // Reschedule shortly after anything that changes what or when to alert.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unsubscribe = useSettings.subscribe((next, previous) => {
      const changed =
        next.location !== previous.location ||
        next.calc !== previous.calc ||
        next.alerts !== previous.alerts ||
        next.customAdhans !== previous.customAdhans ||
        next.clock !== previous.clock ||
        next.language !== previous.language ||
        next.hijriOffset !== previous.hijriOffset ||
        next.notificationsEnabled !== previous.notificationsEnabled;
      if (!changed) return;
      clearTimeout(timer);
      timer = setTimeout(() => {
        void rescheduleNotifications();
        syncWidget();
      }, 600);
    });

    return () => {
      appState.remove();
      unsubscribe();
      clearTimeout(timer);
    };
  }, []);

  const response = useNotificationResponse();
  useEffect(() => {
    const url = response?.notification.request.content.data?.url;
    if (typeof url === 'string' && (url === '/ramadan' || url.startsWith('/azkar/'))) {
      router.push(url as '/ramadan' | `/azkar/${string}`);
      Notifications.clearLastNotificationResponse();
    }
  }, [response]);
}
