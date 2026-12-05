import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { Alert, Linking, Pressable, StyleSheet, View } from 'react-native';

import { Card, Divider, Txt, type IconName } from '@/components/ui';
import { useLanguage } from '@/i18n/language';
import { isSameDay, weekdayOf } from '@/lib/civil-date';
import { formatTime } from '@/lib/format';
import { enableNotifications } from '@/lib/notifications';
import { PRAYER_KEYS, type DayTimes, type Moment, type PrayerKey } from '@/lib/prayer-times';
import { useSettings, type SavedLocation } from '@/store/settings';
import { spacing, useTheme } from '@/theme';

const ICONS: Record<PrayerKey, IconName> = {
  fajr: 'cloudy-night-outline',
  sunrise: 'partly-sunny-outline',
  dhuhr: 'sunny',
  asr: 'sunny-outline',
  maghrib: 'cloudy-outline',
  isha: 'moon-outline',
};

export function PrayerList({
  day,
  moment,
  now,
  location,
}: {
  day: DayTimes;
  moment: Moment;
  now: Date;
  location: SavedLocation;
}) {
  const theme = useTheme();
  const { t, language } = useLanguage();
  const clock = useSettings((state) => state.clock);
  const enabled = useSettings((state) => state.notificationsEnabled);
  const alerts = useSettings((state) => state.alerts.prayers);

  const toggle = async (key: PrayerKey) => {
    void Haptics.selectionAsync();
    const settings = useSettings.getState();
    if (settings.notificationsEnabled) {
      settings.togglePrayerAlert(key);
      return;
    }
    if (!(await enableNotifications())) {
      Alert.alert(t.notifications.enable, t.notifications.denied, [
        { text: t.common.cancel, style: 'cancel' },
        { text: t.location.openSettings, onPress: () => void Linking.openSettings() },
      ]);
      return;
    }
    if (!useSettings.getState().alerts.prayers[key]) useSettings.getState().togglePrayerAlert(key);
  };

  return (
    <Card>
      {PRAYER_KEYS.map((key, index) => {
        const isNext = moment.next.key === key && isSameDay(moment.next.date, day.date);
        const passed = day.times[key] <= now && !(moment.current.key === key && isSameDay(moment.current.date, day.date));
        const name = key === 'dhuhr' && weekdayOf(day.date) === 5 ? t.jumuah : t.prayers[key];
        const on = enabled && alerts[key];
        const color = isNext ? theme.accent : theme.text;
        return (
          <View key={key}>
            {index > 0 ? <Divider /> : null}
            <View style={[styles.row, isNext && { backgroundColor: theme.accentSoft }]}>
              <Ionicons name={ICONS[key]} size={22} color={isNext ? theme.accent : theme.muted} />
              <View style={[styles.main, passed && styles.passed]}>
                <Txt style={[styles.name, { color }]}>{name}</Txt>
                <Txt style={[styles.time, { color }]}>
                  {formatTime(day.times[key], { timeZone: location.timeZone, clock, language })}
                </Txt>
              </View>
              <Pressable
                onPress={() => void toggle(key)}
                hitSlop={8}
                accessibilityRole="switch"
                accessibilityState={{ checked: on }}
                accessibilityLabel={on ? t.home.alertOn(name) : t.home.alertOff(name)}
                style={styles.bell}>
                <Ionicons
                  name={on ? 'notifications' : 'notifications-off-outline'}
                  size={20}
                  color={on ? theme.accent : theme.muted}
                />
              </Pressable>
            </View>
          </View>
        );
      })}
    </Card>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingStart: spacing.lg, paddingEnd: spacing.sm, minHeight: 55 },
  main: { flex: 1, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.sm },
  passed: { opacity: 0.5 },
  name: { fontSize: 17, fontWeight: '600' },
  time: { fontSize: 17, fontWeight: '600', fontVariant: ['tabular-nums'] },
  bell: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
});
