import Ionicons from '@expo/vector-icons/Ionicons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Card, Chevron, Row, Screen, Txt, type IconName } from '@/components/ui';
import { AZKAR, CATEGORY_IDS, type CategoryId } from '@/data/azkar';
import { useNow } from '@/hooks/use-now';
import { useLanguage } from '@/i18n/language';
import { civilDateOf, dateKey } from '@/lib/civil-date';
import { localizeDigits } from '@/lib/format';
import { getMoment, type PrayerKey } from '@/lib/prayer-times';
import { useProgress } from '@/store/progress';
import { useSettings } from '@/store/settings';
import { radius, SKIES, spacing, useTheme } from '@/theme';

const ICONS: Record<CategoryId, IconName> = {
  morning: 'sunny-outline',
  evening: 'partly-sunny-outline',
  afterPrayer: 'checkmark-done-outline',
  sleep: 'moon-outline',
  waking: 'alarm-outline',
  home: 'home-outline',
  mosque: 'business-outline',
};

const SUGGESTION: Record<PrayerKey, { category: CategoryId; sky: PrayerKey }> = {
  fajr: { category: 'morning', sky: 'fajr' },
  sunrise: { category: 'morning', sky: 'sunrise' },
  dhuhr: { category: 'afterPrayer', sky: 'dhuhr' },
  asr: { category: 'evening', sky: 'asr' },
  maghrib: { category: 'evening', sky: 'maghrib' },
  isha: { category: 'sleep', sky: 'isha' },
};

export default function AzkarScreen() {
  const theme = useTheme();
  const { t, language } = useLanguage();
  const now = useNow(60_000);
  const location = useSettings((state) => state.location);
  const calc = useSettings((state) => state.calc);
  const azkar = useProgress((state) => state.azkar);

  const today = dateKey(civilDateOf(now, location?.timeZone));
  const hour = now.getHours();
  const period: PrayerKey = location
    ? getMoment(now, location, calc).current.key
    : hour < 4 || hour >= 20 ? 'isha' : hour < 11 ? 'sunrise' : hour < 15 ? 'dhuhr' : 'asr';
  const suggestion = SUGGESTION[period];

  const doneCount = (category: CategoryId) =>
    azkar.day === today
      ? AZKAR[category].filter((item) => (azkar.counts[`${category}/${item.id}`] ?? 0) >= item.count).length
      : 0;

  const open = (category: CategoryId) => router.push(`/azkar/${category}`);

  return (
    <Screen tab title={t.azkar.title}>
      <Pressable onPress={() => open(suggestion.category)} accessibilityRole="button">
        <LinearGradient colors={SKIES[suggestion.sky]} style={styles.hero}>
          <Ionicons name={ICONS[suggestion.category]} size={34} color="#FFD879" />
          <View style={{ flex: 1 }}>
            <Text style={styles.heroEyebrow}>{t.azkar.suggested}</Text>
            <Text style={styles.heroTitle}>{t.azkar.categories[suggestion.category]}</Text>
          </View>
          <Chevron color="#FFFFFF" size={22} />
        </LinearGradient>
      </Pressable>

      <View style={styles.grid}>
        {CATEGORY_IDS.map((category) => {
          const total = AZKAR[category].length;
          const done = doneCount(category);
          const complete = done === total;
          return (
            <Pressable
              key={category}
              onPress={() => open(category)}
              accessibilityRole="button"
              style={({ pressed }) => [styles.tileWrap, { opacity: pressed ? 0.7 : 1 }]}>
              <Card style={styles.tile}>
                <View style={[styles.badge, { backgroundColor: complete ? theme.successSoft : theme.accentSoft }]}>
                  <Ionicons
                    name={complete ? 'checkmark' : ICONS[category]}
                    size={22}
                    color={complete ? theme.success : theme.accent}
                  />
                </View>
                <Txt variant="heading" numberOfLines={1} adjustsFontSizeToFit>
                  {t.azkar.categories[category]}
                </Txt>
                <Txt variant="caption" muted>
                  {done > 0
                    ? localizeDigits(`${done} / ${total}`, language)
                    : t.azkar.items(localizeDigits(total, language))}
                </Txt>
                <View style={[styles.track, { backgroundColor: theme.surfaceAlt }]}>
                  <View
                    style={[
                      styles.fill,
                      { width: `${(done / total) * 100}%`, backgroundColor: complete ? theme.success : theme.accent },
                    ]}
                  />
                </View>
              </Card>
            </Pressable>
          );
        })}
      </View>

      <Card>
        <Row icon="radio-button-on-outline" label={t.azkar.tasbih} onPress={() => router.push('/tasbih')} />
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { flexDirection: 'row', alignItems: 'center', gap: spacing.lg, padding: spacing.xl, borderRadius: radius.lg },
  heroEyebrow: { color: '#FFFFFFC7', fontSize: 13, fontWeight: '600' },
  heroTitle: { color: '#FFFFFF', fontSize: 23, lineHeight: 34, fontWeight: '800' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: spacing.md },
  tileWrap: { width: '48.4%' },
  tile: { padding: spacing.md, gap: 4 },
  badge: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center', marginBottom: spacing.xs },
  track: { height: 4, borderRadius: 2, overflow: 'hidden', marginTop: spacing.xs },
  fill: { height: 4 },
});
