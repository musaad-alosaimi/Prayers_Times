import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Sky } from '@/components/sky';
import { useLanguage } from '@/i18n/language';
import { weekdayOf } from '@/lib/civil-date';
import { formatCountdown, formatGregorian, formatHijri, splitTime } from '@/lib/format';
import { toHijri } from '@/lib/hijri';
import { getIqama, type Moment, type PrayerEvent } from '@/lib/prayer-times';
import { useSettings, type SavedLocation } from '@/store/settings';
import { radius, spacing } from '@/theme';

export function Hero({ moment, now, location }: { moment: Moment; now: Date; location: SavedLocation }) {
  const { t, language, isRTL } = useLanguage();
  const insets = useSafeAreaInsets();
  const clock = useSettings((state) => state.clock);
  const hijriOffset = useSettings((state) => state.hijriOffset);
  const showIqama = useSettings((state) => state.showIqama);
  const iqamaMinutes = useSettings((state) => state.iqamaMinutes);

  const { next, current, progress, today } = moment;
  const nameOf = (event: PrayerEvent) =>
    event.key === 'dhuhr' && weekdayOf(event.date) === 5 ? t.jumuah : t.prayers[event.key];
  const time = splitTime(next.time, { timeZone: location.timeZone, clock, language });
  const iqama = showIqama ? getIqama(now, current, iqamaMinutes) : null;

  return (
    <Sky period={current.key} style={[styles.hero, { paddingTop: insets.top + spacing.sm }]}>
      <View style={styles.topRow}>
        <Pressable
          onPress={() => router.push('/location')}
          accessibilityRole="button"
          accessibilityLabel={`${t.home.changeLocation}: ${location.name[language]}`}
          style={styles.chip}>
          <Ionicons name={location.source === 'gps' ? 'navigate' : 'location'} size={15} color="#FFFFFF" />
          <Text style={styles.chipText} numberOfLines={1}>
            {location.name[language]}
          </Text>
          <Ionicons name="chevron-down" size={14} color="#FFFFFF" />
        </Pressable>
        <Pressable
          onPress={() => router.push('/timetable')}
          accessibilityRole="button"
          accessibilityLabel={t.home.timetable}
          style={styles.iconButton}>
          <Ionicons name="calendar-outline" size={19} color="#FFFFFF" />
        </Pressable>
      </View>

      <View style={styles.center}>
        <Text style={styles.eyebrow}>{t.home.nextPrayer}</Text>
        <Text style={styles.name}>{nameOf(next)}</Text>
        <Text style={styles.time}>
          {time.clock}
          {time.period ? <Text style={styles.period}> {time.period}</Text> : null}
        </Text>
        <View style={styles.countdownPill}>
          <Text style={styles.countdown}>{formatCountdown(next.time.getTime() - now.getTime(), language)}</Text>
          <Text style={styles.remaining}>{t.home.remaining}</Text>
        </View>

        <View
          style={styles.track}
          accessibilityRole="progressbar"
          accessibilityValue={{ min: 0, max: 100, now: Math.round(progress * 100) }}>
          <View style={[styles.fill, { width: `${progress * 100}%` }]} />
        </View>
        <View style={styles.trackLabels}>
          <Text style={styles.trackLabel}>{nameOf(current)}</Text>
          <Text style={styles.trackLabel}>{nameOf(next)}</Text>
        </View>

        {iqama ? (
          <View style={styles.iqama}>
            <Ionicons name="timer-outline" size={16} color="#1D1B16" />
            <Text style={styles.iqamaText}>
              {t.home.iqamaIn(nameOf(current))} {formatCountdown(iqama.time.getTime() - now.getTime(), language)}
            </Text>
          </View>
        ) : null}
      </View>

      <View style={styles.dates}>
        <Text style={styles.hijri}>{formatHijri(toHijri(today.date, hijriOffset), language)}</Text>
        <Text style={[styles.gregorian, isRTL && { writingDirection: 'rtl' }]}>
          {formatGregorian(today.date, language)}
        </Text>
      </View>
    </Sky>
  );
}

const styles = StyleSheet.create({
  hero: {
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.xxl + spacing.lg,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    gap: spacing.lg,
  },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: spacing.md },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFFFFF24',
    paddingHorizontal: spacing.md,
    height: 38,
    borderRadius: radius.pill,
    flexShrink: 1,
  },
  chipText: { color: '#FFFFFF', fontSize: 15, fontWeight: '600', flexShrink: 1 },
  iconButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#FFFFFF24',
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { alignItems: 'center' },
  eyebrow: { color: '#FFFFFFC7', fontSize: 14, fontWeight: '600' },
  name: { color: '#FFFFFF', fontSize: 34, lineHeight: 48, fontWeight: '800' },
  time: { color: '#FFFFFF', fontSize: 54, lineHeight: 64, fontWeight: '200', fontVariant: ['tabular-nums'] },
  period: { fontSize: 22, fontWeight: '400' },
  countdownPill: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    backgroundColor: '#00000038',
    paddingHorizontal: spacing.lg,
    paddingVertical: 7,
    borderRadius: radius.pill,
    marginTop: spacing.xs,
  },
  countdown: { color: '#FFFFFF', fontSize: 19, fontWeight: '700', fontVariant: ['tabular-nums'] },
  remaining: { color: '#FFFFFFC7', fontSize: 13 },
  track: {
    alignSelf: 'stretch',
    height: 4,
    borderRadius: 2,
    backgroundColor: '#FFFFFF33',
    marginTop: spacing.lg,
    overflow: 'hidden',
  },
  fill: { height: 4, borderRadius: 2, backgroundColor: '#FFD879' },
  trackLabels: { alignSelf: 'stretch', flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  trackLabel: { color: '#FFFFFFC7', fontSize: 12 },
  iqama: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#FFD879',
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    marginTop: spacing.md,
  },
  iqamaText: { color: '#1D1B16', fontWeight: '700', fontSize: 13, fontVariant: ['tabular-nums'] },
  dates: { alignItems: 'center' },
  hijri: { color: '#FFFFFF', fontSize: 16, fontWeight: '700' },
  gregorian: { color: '#FFFFFFC7', fontSize: 13, marginTop: 2 },
});
