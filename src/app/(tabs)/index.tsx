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
import { Button, Card, Row, Section, Txt, type IconName } from '@/components/ui';
import { useNow } from '@/hooks/use-now';
import { useLanguage } from '@/i18n/language';
import { addDays, civilDateOf, dateKey } from '@/lib/civil-date';
import { formatCountdown, formatGregorian, formatHijri, formatTime, localizeDigits } from '@/lib/format';
import { toHijri } from '@/lib/hijri';
import { enableNotifications } from '@/lib/notifications';
import { computeDay, getMoment } from '@/lib/prayer-times';
import { getFasting, nextFastingEvent, ramadanStatus } from '@/lib/ramadan';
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
  const imsakMinutes = useSettings((state) => state.imsakMinutes);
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
  const fasting = getFasting(now, location, calc, imsakMinutes, hijriOffset);
  const ramadan = ramadanStatus(civilDateOf(now, location.timeZone), hijriOffset);
  const ramadanLabel = ramadan.active
    ? t.ramadan.day(localizeDigits(ramadan.day, language))
    : t.ramadan.startsIn(ramadan.daysUntil, localizeDigits(ramadan.daysUntil, language));
  // While a fast is on or coming, the Ramadan tile is its countdown.
  const waiting = fasting ? nextFastingEvent(fasting, now) : null;
  const waitingLabels = { imsak: t.ramadan.imsakIn, fajr: t.ramadan.fajrIn, iftar: t.ramadan.iftarIn };

  const arrow = (direction: 1 | -1) => (
    <Pressable
      onPress={() => setOffset((value) => value + direction)}
      accessibilityRole="button"
      hitSlop={6}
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

        {/* Sized so everything down to the night prayer times fits a typical phone without scrolling. */}
        <View style={styles.body}>
          <View style={styles.tiles}>
            <Tile icon="location" label={t.home.mosques} onPress={() => router.push('/mosques')} />
            <Tile
              icon="moon"
              label={waiting ? waitingLabels[waiting.kind] : t.home.ramadan}
              detail={waiting ? formatCountdown(waiting.time.getTime() - now.getTime(), language) : ramadanLabel}
              highlight={waiting !== null}
              onPress={() => router.push('/ramadan')}
            />
          </View>

          <View style={styles.dayRow}>
            {arrow(-1)}
            <Pressable
              style={styles.dayLabel}
              disabled={offset === 0}
              onPress={() => setOffset(0)}
              accessibilityRole="button">
              <Txt style={styles.dayDate}>{formatHijri(toHijri(shownDate, hijriOffset), language)}</Txt>
              <Txt variant="caption" muted style={styles.centred}>
                {offset === 0
                  ? `${t.home.today} · ${formatGregorian(shownDate, language)}`
                  : `${formatGregorian(shownDate, language)} · ${t.home.backToToday}`}
              </Txt>
            </Pressable>
            {arrow(1)}
          </View>

          <PrayerList day={day} moment={moment} now={now} location={location} />

          <Section label={t.home.sunnahTimes}>
            <Card style={styles.night}>
              <NightTime icon="moon-outline" label={t.home.middleOfNight} value={formatTime(day.middleOfNight, timeOptions)} />
              <View style={[styles.nightDivider, { backgroundColor: theme.border }]} />
              <NightTime icon="star-outline" label={t.home.lastThird} value={formatTime(day.lastThird, timeOptions)} />
            </Card>
          </Section>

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

          <Card>
            <Row icon="calendar-outline" label={t.home.timetable} onPress={() => router.push('/timetable')} />
          </Card>
        </View>
      </ScrollView>
      {scrolled ? <StatusBarBackdrop color={skyTop} /> : null}
    </>
  );
}

function Tile({
  icon,
  label,
  detail,
  highlight,
  onPress,
}: {
  icon: IconName;
  label: string;
  detail?: string;
  highlight?: boolean;
  onPress: () => void;
}) {
  const theme = useTheme();
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [styles.tile, { opacity: pressed ? 0.7 : 1 }]}>
      <Card style={[styles.tileCard, highlight && { backgroundColor: theme.accentSoft, borderColor: theme.accent }]}>
        <Ionicons name={icon} size={22} color={theme.accent} />
        <View style={styles.tileTexts}>
          <Txt variant="label">{label}</Txt>
          {detail ? (
            <Txt variant="caption" muted={!highlight} style={highlight && [styles.tileCountdown, { color: theme.accent }]}>
              {detail}
            </Txt>
          ) : null}
        </View>
      </Card>
    </Pressable>
  );
}

function NightTime({ icon, label, value }: { icon: IconName; label: string; value: string }) {
  const theme = useTheme();
  return (
    <View style={styles.nightItem} accessible>
      <View style={styles.nightValue}>
        <Ionicons name={icon} size={18} color={theme.accent} />
        <Txt style={styles.nightTime}>{value}</Txt>
      </View>
      <Txt variant="caption" muted style={styles.centred}>
        {label}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  overscroll: { position: 'absolute', top: -600, height: 600, start: 0, end: 0 },
  body: { paddingHorizontal: spacing.lg, paddingTop: 10, gap: spacing.sm },
  tiles: { flexDirection: 'row', gap: spacing.sm },
  tile: { flex: 1 },
  tileCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    minHeight: 52,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
  },
  tileTexts: { flexShrink: 1 },
  tileCountdown: { fontWeight: '700', fontVariant: ['tabular-nums'] },
  dayRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  dayLabel: { flex: 1, alignItems: 'center' },
  dayDate: { fontSize: 16, lineHeight: 22, fontWeight: '700', textAlign: 'center' },
  centred: { textAlign: 'center' },
  arrow: { width: 36, height: 36, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  night: { flexDirection: 'row', paddingVertical: spacing.sm },
  nightItem: { flex: 1, alignItems: 'center', paddingHorizontal: spacing.xs },
  nightValue: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  nightTime: { fontSize: 17, fontWeight: '700', fontVariant: ['tabular-nums'] },
  nightDivider: { width: StyleSheet.hairlineWidth },
  promo: { padding: spacing.lg, gap: spacing.md },
});
