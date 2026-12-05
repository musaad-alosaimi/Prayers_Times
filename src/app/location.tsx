import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  I18nManager,
  Linking,
  Platform,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Divider, Row, Txt } from '@/components/ui';
import { searchCities, type City } from '@/data/cities';
import { useLanguage } from '@/i18n/language';
import { refreshDeviceLocation, selectCity, type RefreshResult } from '@/lib/location';
import { mergeResults, searchPlaces, type FoundPlace } from '@/lib/places';
import { openPlaces } from '@/lib/places-db';
import { useSettings } from '@/store/settings';
import { radius, spacing, useTheme } from '@/theme';

/** iOS reads 'left' as "start" while native RTL is on; Android always takes it literally. */
function inputAlign(isRTL: boolean): 'left' | 'right' {
  const mirrored = Platform.OS === 'ios' && I18nManager.isRTL;
  return isRTL !== mirrored ? 'right' : 'left';
}

const SEARCH_DELAY_MS = 200;

/** Searches every saved town and village, a moment after typing stops. */
function usePlaceSearch(query: string, near: { latitude: number; longitude: number } | null) {
  const [result, setResult] = useState<{ query: string; places: FoundPlace[] }>({ query: '', places: [] });
  const latitude = near?.latitude;
  const longitude = near?.longitude;
  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      let places: FoundPlace[] = [];
      try {
        const db = await openPlaces();
        const from = latitude === undefined || longitude === undefined ? null : { latitude, longitude };
        if (db) places = await searchPlaces(db, query, from);
      } catch {
        // The major cities are still listed.
      }
      if (!cancelled) setResult({ query, places });
    }, SEARCH_DELAY_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, latitude, longitude]);
  return { places: result.query === query ? result.places : [], searching: result.query !== query };
}

/** Region and country, to tell apart places that share a name. */
function describe(city: City | FoundPlace, language: 'en' | 'ar'): string | undefined {
  if (!('region' in city)) return undefined;
  const parts = [city.region[language], city.country[language]].filter(Boolean);
  return parts.join(language === 'ar' ? '، ' : ', ') || undefined;
}

export default function LocationScreen() {
  const theme = useTheme();
  const { t, language, isRTL } = useLanguage();
  const insets = useSafeAreaInsets();
  const location = useSettings((state) => state.location);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Exclude<RefreshResult, 'ok'> | null>(null);

  const { places, searching } = usePlaceSearch(query.trim(), location);
  const results = query.trim() ? mergeResults(searchCities(query), places) : searchCities('');

  const close = () => (router.canGoBack() ? router.back() : router.replace('/'));

  const useDevice = async () => {
    setBusy(true);
    setProblem(null);
    const result = await refreshDeviceLocation({ prompt: true });
    setBusy(false);
    if (result === 'ok') close();
    else setProblem(result);
  };

  return (
    <FlatList
      style={{ backgroundColor: theme.background }}
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode="on-drag"
      contentContainerStyle={{ padding: spacing.lg, paddingBottom: insets.bottom + spacing.xxl }}
      data={results}
      keyExtractor={(city) => ('id' in city ? String(city.id) : `${city.countryCode}-${city.en}`)}
      ListHeaderComponent={
        <View style={styles.header}>
          {busy ? (
            <ActivityIndicator color={theme.accent} style={{ height: 50 }} />
          ) : (
            <Button icon="navigate" label={t.location.useMyLocation} onPress={() => void useDevice()} />
          )}
          {problem ? (
            <View style={{ gap: spacing.sm }} accessibilityLiveRegion="polite">
              <Txt style={{ color: theme.danger }}>{problem === 'denied' ? t.location.denied : t.location.unavailable}</Txt>
              {problem === 'denied' ? (
                <Button kind="secondary" label={t.location.openSettings} onPress={() => void Linking.openSettings()} />
              ) : null}
            </View>
          ) : null}
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t.location.search}
            placeholderTextColor={theme.muted}
            autoCorrect={false}
            clearButtonMode="while-editing"
            accessibilityLabel={t.location.search}
            style={[
              styles.input,
              {
                backgroundColor: theme.surface,
                color: theme.text,
                borderColor: theme.border,
                textAlign: inputAlign(isRTL),
              },
            ]}
          />
        </View>
      }
      ListEmptyComponent={
        searching ? (
          <ActivityIndicator color={theme.accent} />
        ) : (
          <Txt muted style={{ textAlign: 'center' }}>{t.location.noResults}</Txt>
        )
      }
      ListFooterComponent={
        <Txt variant="caption" muted style={styles.source}>
          {t.location.source}
        </Txt>
      }
      ItemSeparatorComponent={Divider}
      renderItem={({ item }) => (
        <View style={{ backgroundColor: theme.surface }}>
          <Row
            label={item[language]}
            hint={describe(item, language)}
            selected={
              location?.source === 'city' &&
              location.latitude === item.latitude &&
              location.longitude === item.longitude
            }
            onPress={() => {
              selectCity(item);
              close();
            }}
          />
        </View>
      )}
    />
  );
}

const styles = StyleSheet.create({
  header: { gap: spacing.md, marginBottom: spacing.lg },
  source: { textAlign: 'center', marginTop: spacing.lg },
  input: { height: 48, borderRadius: radius.sm, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: spacing.lg, fontSize: 16 },
});
