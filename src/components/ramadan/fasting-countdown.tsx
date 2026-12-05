import { StyleSheet, Text } from 'react-native';

import { Sky } from '@/components/sky';
import { useLanguage } from '@/i18n/language';
import { formatCountdown, localizeDigits } from '@/lib/format';
import { toHijri } from '@/lib/hijri';
import { nextFastingEvent, type Fasting } from '@/lib/ramadan';
import { useSettings } from '@/store/settings';
import { radius, spacing } from '@/theme';

/** The countdown that matters right now in Ramadan: to imsak, then Fajr, then iftar. */
export function FastingCountdown({ fasting, now }: { fasting: Fasting; now: Date }) {
  const { t, language } = useLanguage();
  const hijriOffset = useSettings((state) => state.hijriOffset);

  const next = nextFastingEvent(fasting, now);
  const labels = { imsak: t.ramadan.imsakIn, fajr: t.ramadan.fajrIn, iftar: t.ramadan.iftarIn };
  const day = localizeDigits(toHijri(fasting.date, hijriOffset).day, language);

  return (
    <Sky period={fasting.phase === 'fast' ? 'maghrib' : 'isha'} style={styles.card}>
      <Text style={styles.eyebrow}>{t.ramadan.day(day)}</Text>
      <Text style={styles.label}>{labels[next.kind]}</Text>
      <Text style={styles.countdown}>{formatCountdown(next.time.getTime() - now.getTime(), language)}</Text>
    </Sky>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.lg, padding: spacing.xl, paddingBottom: spacing.xxl * 2, alignItems: 'center' },
  eyebrow: { color: '#FFFFFFC7', fontSize: 13, fontWeight: '600' },
  label: { color: '#FFFFFF', fontSize: 20, lineHeight: 30, fontWeight: '700', marginTop: spacing.xs },
  countdown: { color: '#FFD879', fontSize: 44, lineHeight: 54, fontWeight: '300', fontVariant: ['tabular-nums'] },
});
