import { useFocusEffect } from 'expo-router';
import { Fragment, useCallback, useState } from 'react';
import { AppState, Linking, Platform } from 'react-native';

import { AdhanPicker } from '@/components/adhan-picker';
import { OnTimeAlertsCard } from '@/components/on-time-alerts-card';
import { Button, Card, Divider, Screen, Section, Segmented, SwitchRow, Txt } from '@/components/ui';
import { useLanguage } from '@/i18n/language';
import { localizeDigits } from '@/lib/format';
import { enableNotifications, hasNotificationPermission, sendTestNotification } from '@/lib/notifications';
import { PRAYER_KEYS } from '@/lib/prayer-times';
import { useSettings } from '@/store/settings';
import { spacing } from '@/theme';

const LEAD_TIMES = [0, 5, 10, 15, 30];

export default function NotificationsScreen() {
  const { t, language } = useLanguage();
  const enabled = useSettings((state) => state.notificationsEnabled);
  const alerts = useSettings((state) => state.alerts);
  const [blocked, setBlocked] = useState(false);

  // Permission can change in system settings while this screen stays open.
  useFocusEffect(
    useCallback(() => {
      const check = () =>
        void hasNotificationPermission().then((granted) => {
          if (granted) setBlocked(false);
          else if (useSettings.getState().notificationsEnabled) setBlocked(true);
        });
      check();
      const subscription = AppState.addEventListener('change', (state) => state === 'active' && check());
      return () => subscription.remove();
    }, []),
  );

  const setEnabled = async (value: boolean) => {
    if (!value) {
      setBlocked(false);
      useSettings.getState().update({ notificationsEnabled: false });
      return;
    }
    setBlocked(!(await enableNotifications()));
  };

  const { updateAlerts, togglePrayerAlert } = useSettings.getState();
  const testButton = (
    <Button kind="secondary" icon="paper-plane-outline" label={t.notifications.test} onPress={() => void sendTestNotification()} />
  );

  return (
    <Screen>
      <Section hint={t.notifications.note}>
        <Card>
          <SwitchRow label={t.notifications.enable} value={enabled && !blocked} onChange={(value) => void setEnabled(value)} />
        </Card>
      </Section>

      {blocked ? (
        <Card style={{ padding: spacing.lg, gap: spacing.md }}>
          <Txt>{t.notifications.denied}</Txt>
          <Button label={t.location.openSettings} onPress={() => void Linking.openSettings()} />
        </Card>
      ) : null}

      {Platform.OS === 'android' ? (
        <Section label={t.notifications.sound} hint={t.notifications.soundHint}>
          <Segmented
            value={alerts.sound}
            onChange={(sound) => updateAlerts({ sound })}
            options={[
              { value: 'default', label: t.notifications.soundDefault },
              { value: 'adhan', label: t.notifications.soundAdhan },
            ]}
          />
          {alerts.sound === 'adhan' ? <AdhanPicker /> : null}
          {enabled && !blocked ? testButton : null}
        </Section>
      ) : null}

      {enabled && !blocked ? (
        <>
          <OnTimeAlertsCard />

          <Section label={t.notifications.perPrayer}>
            <Card>
              {PRAYER_KEYS.map((key, index) => (
                <Fragment key={key}>
                  {index > 0 ? <Divider /> : null}
                  <SwitchRow label={t.prayers[key]} value={alerts.prayers[key]} onChange={() => togglePrayerAlert(key)} />
                </Fragment>
              ))}
            </Card>
          </Section>

          <Section label={t.notifications.preReminder}>
            <Segmented
              value={alerts.preReminderMinutes}
              onChange={(preReminderMinutes) => updateAlerts({ preReminderMinutes })}
              options={LEAD_TIMES.map((value) => ({
                value,
                label: value === 0 ? t.common.off : t.common.minutes(localizeDigits(value, language)),
              }))}
            />
          </Section>

          <Card>
            <SwitchRow
              label={t.notifications.azkarReminders}
              value={alerts.azkarReminders}
              onChange={(azkarReminders) => updateAlerts({ azkarReminders })}
            />
          </Card>

          {Platform.OS === 'android' ? null : testButton}
        </>
      ) : null}
    </Screen>
  );
}
