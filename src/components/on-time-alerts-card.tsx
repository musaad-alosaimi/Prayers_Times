import * as Notifications from 'expo-notifications';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { AppState, Platform } from 'react-native';

import { Button, Card, Txt } from '@/components/ui';
import { useLanguage } from '@/i18n/language';
import { rescheduleNotifications } from '@/lib/notifications';
import { spacing } from '@/theme';

async function isMissingExactAlarms(): Promise<boolean> {
  if (Platform.OS !== 'android') return false;
  return !(await Notifications.getExactAlarmPermissionsAsync()).granted;
}

/**
 * Android 14 and later leaves "Alarms & reminders" off for new installs, and alerts can then
 * arrive late. Renders nothing once it is allowed, and on other platforms.
 */
export function OnTimeAlertsCard() {
  const { t } = useLanguage();
  const [missing, setMissing] = useState(false);

  const check = useCallback(() => {
    isMissingExactAlarms().then(setMissing, () => setMissing(false));
  }, []);

  // The setting lives in the system app, so look again whenever the user comes back.
  useFocusEffect(
    useCallback(() => {
      check();
      const subscription = AppState.addEventListener('change', (state) => state === 'active' && check());
      return () => subscription.remove();
    }, [check]),
  );

  if (!missing) return null;

  const allow = async () => {
    await Notifications.requestExactAlarmPermissionsAsync();
    check();
    await rescheduleNotifications();
  };

  return (
    <Card style={{ padding: spacing.lg, gap: spacing.md }}>
      <Txt variant="heading">{t.notifications.onTimeTitle}</Txt>
      <Txt muted>{t.notifications.onTimeBody}</Txt>
      <Button
        icon="alarm-outline"
        label={t.notifications.onTimeAllow}
        onPress={() => void allow().catch((error) => console.warn('Could not open alarm settings', error))}
      />
    </Card>
  );
}
