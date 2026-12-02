import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { Redirect, Stack, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ZikrCard } from '@/components/azkar/zikr-card';
import { Card, Txt, type IconName } from '@/components/ui';
import { AZKAR, isCategoryId, type CategoryId, type Zikr } from '@/data/azkar';
import { useNow } from '@/hooks/use-now';
import { useLanguage } from '@/i18n/language';
import { civilDateOf, dateKey } from '@/lib/civil-date';
import { localizeDigits } from '@/lib/format';
import { useProgress } from '@/store/progress';
import { useSettings } from '@/store/settings';
import { radius, spacing, useTheme } from '@/theme';

export default function CategoryScreen() {
  const { category } = useLocalSearchParams<{ category: string }>();
  return isCategoryId(category) ? <Category id={category} /> : <Redirect href="/azkar" />;
}

function Category({ id }: { id: CategoryId }) {
  const theme = useTheme();
  const { t, language } = useLanguage();
  const insets = useSafeAreaInsets();
  const now = useNow(60_000);
  const location = useSettings((state) => state.location);
  const scale = useSettings((state) => state.azkarScale);
  const showTranslation = useSettings((state) => state.showTranslation);
  const showTransliteration = useSettings((state) => state.showTransliteration);
  const azkar = useProgress((state) => state.azkar);

  const items = AZKAR[id];
  const today = dateKey(civilDateOf(now, location?.timeZone));
  const countOf = (item: Zikr) => (azkar.day === today ? (azkar.counts[`${id}/${item.id}`] ?? 0) : 0);
  const finished = items.filter((item) => countOf(item) >= item.count).length;

  const list = useRef<FlatList<Zikr>>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const count = useCallback(
    (item: Zikr, index: number) => {
      const key = `${id}/${item.id}`;
      const state = useProgress.getState();
      const before = state.azkar.day === today ? (state.azkar.counts[key] ?? 0) : 0;
      if (before >= item.count) return;
      state.countZikr(today, key, item.count);
      if (before + 1 < item.count) {
        void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        return;
      }
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      if (index + 1 < items.length) {
        timer.current = setTimeout(() => {
          list.current?.scrollToIndex({ index: index + 1, animated: true, viewOffset: spacing.md });
        }, 350);
      }
    },
    [id, items.length, today],
  );

  const tool = (icon: IconName, label: string, onPress: () => void, active = false) => (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: active }}
      style={({ pressed }) => [
        styles.tool,
        { backgroundColor: active ? theme.accentSoft : theme.surface, opacity: pressed ? 0.6 : 1 },
      ]}>
      <Ionicons name={icon} size={20} color={theme.accent} />
    </Pressable>
  );

  const update = useSettings.getState().update;
  const resize = (step: number) =>
    update({ azkarScale: Math.round(Math.min(1.6, Math.max(0.8, scale + step)) * 10) / 10 });

  return (
    <>
      <Stack.Screen options={{ title: t.azkar.categories[id] }} />
      <FlatList
        ref={list}
        style={{ backgroundColor: theme.background }}
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xxl }]}
        data={items}
        keyExtractor={(item) => item.id}
        onScrollToIndexFailed={({ index, averageItemLength }) =>
          list.current?.scrollToOffset({ offset: index * averageItemLength, animated: true })
        }
        ListHeaderComponent={
          <View style={styles.toolbar}>
            <Txt variant="label" muted style={{ flex: 1 }}>
              {localizeDigits(`${finished} / ${items.length}`, language)} · {t.azkar.done}
            </Txt>
            {tool('remove', t.azkar.smaller, () => resize(-0.1))}
            {tool('add', t.azkar.larger, () => resize(0.1))}
            {language === 'en' ? (
              <>
                {tool('language', t.azkar.translation, () => update({ showTranslation: !showTranslation }), showTranslation)}
                {tool('text', t.azkar.transliteration, () => update({ showTransliteration: !showTransliteration }), showTransliteration)}
              </>
            ) : null}
            {tool('refresh', t.azkar.resetAll, () => {
              useProgress.getState().resetCategory(id);
              list.current?.scrollToOffset({ offset: 0, animated: true });
            })}
          </View>
        }
        ListFooterComponent={
          finished === items.length ? (
            <Card style={[styles.finished, { backgroundColor: theme.successSoft }]}>
              <Ionicons name="sparkles" size={28} color={theme.success} />
              <Txt variant="heading" style={{ color: theme.success }}>
                {t.azkar.allDone}
              </Txt>
            </Card>
          ) : undefined
        }
        renderItem={({ item, index }) => (
          <ZikrCard
            zikr={item}
            position={localizeDigits(`${index + 1} / ${items.length}`, language)}
            done={countOf(item)}
            onCount={() => count(item, index)}
          />
        )}
      />
    </>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  tool: { width: 38, height: 38, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  finished: { alignItems: 'center', gap: spacing.sm, padding: spacing.xl },
});
