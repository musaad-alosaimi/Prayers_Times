import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useIsFocused } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useMemo, useState } from 'react';
import { Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Hero } from '@/components/home/hero';
import { PrayerList } from '@/components/home/prayer-list';
import { Welcome } from '@/components/home/welcome';
import { OnTimeAlertsCard } from '@/components/on-time-alerts-card';
import { StatusBarBackdrop } from '@/components/status-bar-backdrop';
import { Button, Card, Divider, Row, Section, Txt } from '@/components/ui';
import { useNow } from '@/hooks/use-now';
import { useLanguage } from '@/i18n/language';
import { addDays, civilDateOf, dateKey } from '@/lib/civil-date';
import { formatGregorian, formatHijri, formatTime } from '@/lib/format';
import { toHijri } from '@/lib/hijri';
import { enableNotifications } from '@/lib/notifications';
import { computeDay, getMoment } from '@/lib/prayer-times';
import { useSettings, type SavedLocation } from '@/store/settings';
import { radius, SKIES, spacing, useTheme } from '@/theme';

export default function PrayersScreen() {
  const location = useSettings((state) => state.location);
  const focused = useIsFocused();
  return (
    <>
      {/* The header is always dark enough for light status bar text. */}
      {focused ? <StatusBar style="light" /> : null}
      {location ? <Prayers location={location} /> : <Welcome />}
    </>
  );
}

function Prayers({ location }: { location: SavedLocation }) {
  const theme = useTheme();
  const { t, language, isRTL } = useLanguage();
  const insets = useSafeAreaInsets();
  const now = useNow();
  const calc = useSettings((state) => state.calc);
  const clock = useSettings((state) => state.clock);
  const hijriOffset = useSettings((state) => state.hijriOffset);
  const alertsOn = useSettings((state) => state.notificationsEnabled);
  const [offset, setOffset] = useState(0);
  const [scrolled, setScrolled] = useState(false);

  const moment = getMoment(now, location, calc);
  const shownDate = addDays(civilDateOf(now, location.timeZone), offset);
  const shownKey = dateKey(shownDate);
  const day = useMemo(
    () => computeDay(shownDate, location, calc),
    // `shownKey` stands in for `shownDate`, which is a new object every second.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [shownKey, location, calc],
  );
  const timeOptions = { timeZone: location.timeZone, clock, language };

  const arrow = (direction: 1 | -1) => (
    <Pressable
      onPress={() => setOffset((value) => value + direction)}
      accessibilityRole="button"
      accessibilityLabel={direction > 0 ? t.home.nextDay : t.home.previousDay}
      style={({ pressed }) => [styles.arrow, { backgroundColor: theme.surface, opacity: pressed ? 0.6 : 1 }]}>
      <Ionicons name={(direction > 0) !== isRTL ? 'chevron-forward' : 'chevron-back'} size={18} color={theme.accent} />
    </Pressable>
  );

  const skyTop = SKIES[moment.current.key][0];

  return (
    <>
      <ScrollView
        style={{ backgroundColor: theme.background }}
        contentInsetAdjustmentBehavior="never"
        scrollEventThrottle={16}
        onScroll={(event) => setScrolled(event.nativeEvent.contentOffset.y > 2)}
        contentContainerStyle={{ paddingBottom: Platform.OS === 'ios' ? insets.bottom + 100 : spacing.xl }}>
        {/* Keeps the sky going when the page is pulled down past its top. */}
        <View style={[styles.overscroll, { backgroundColor: skyTop }]} />
        <Hero moment={moment} now={now} location={location} />

        <View style={styles.body}>
          <View style={styles.dayRow}>
            {arrow(-1)}
            <Pressable
              style={styles.dayLabel}
              disabled={offset === 0}
              onPress={() => setOffset(0)}
              accessibilityRole="button">
              <Txt variant="heading">{offset === 0 ? t.home.today : formatHijri(toHijri(shownDate, hijriOffset), language)}</Txt>
              {offset === 0 ? null : (
                <Txt variant="caption" muted>
                  {formatGregorian(shownDate, language)} · {t.home.backToToday}
                </Txt>
              )}
            </Pressable>
            {arrow(1)}
          </View>

          <PrayerList day={day} moment={moment} now={now} location={location} />

          {alertsOn ? (
            <OnTimeAlertsCard />
          ) : (
            <Card style={styles.promo}>
              <Txt variant="heading">{t.home.enableAlertsTitle}</Txt>
              <Txt muted>{t.home.enableAlertsBody}</Txt>
              <Button
                icon="notifications-outline"
                label={t.home.enableAlerts}
                onPress={() =>
                  void enableNotifications().then((granted) => {
                    if (!granted) router.push('/settings/notifications');
                  })
                }
              />
            </Card>
          )}

          <Section label={t.home.sunnahTimes}>
            <Card>
              <Row icon="moon-outline" label={t.home.middleOfNight} value={formatTime(day.middleOfNight, timeOptions)} />
              <Divider />
              <Row icon="star-outline" label={t.home.lastThird} value={formatTime(day.lastThird, timeOptions)} />
            </Card>
          </Section>

          <Card>
            <Row icon="calendar-outline" label={t.home.timetable} onPress={() => router.push('/timetable')} />
          </Card>
        </View>
      </ScrollView>
      {scrolled ? <StatusBarBackdrop color={skyTop} /> : null}
    </>
  );
}

const styles = StyleSheet.create({
  overscroll: { position: 'absolute', top: -600, height: 600, start: 0, end: 0 },
  body: { padding: spacing.lg, gap: spacing.lg },
  dayRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  dayLabel: { flex: 1, alignItems: 'center' },
  arrow: { width: 40, height: 40, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  promo: { padding: spacing.lg, gap: spacing.md },
});
