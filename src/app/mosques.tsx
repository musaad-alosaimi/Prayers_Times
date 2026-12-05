import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, Linking, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { MosqueMap } from '@/components/mosques/mosque-map';
import { Button, Card, Screen, Segmented, Txt } from '@/components/ui';
import { useLanguage } from '@/i18n/language';
import { localizeDigits } from '@/lib/format';
import { refreshDeviceLocation } from '@/lib/location';
import {
  directionsUrl,
  loadMosques,
  mapNoteUrl,
  nearestMosques,
  searchUrl,
  withFix,
  type NearbyMosque,
} from '@/lib/mosques';
import { useSettings, type SavedLocation } from '@/store/settings';
import { radius, spacing, useTheme } from '@/theme';

const MAX_RESULTS = 100;
const MAX_KM = 30;

export default function MosquesScreen() {
  const { t } = useLanguage();
  const location = useSettings((state) => state.location);
  if (!location) {
    return (
      <Screen>
        <Txt>{t.mosques.noLocation}</Txt>
        <Button icon="location-outline" label={t.mosques.chooseLocation} onPress={() => router.push('/location')} />
      </Screen>
    );
  }
  return <Mosques location={location} />;
}

function open(url: string) {
  Linking.openURL(url).catch((error) => console.warn('Could not open the maps link', error));
}

function Mosques({ location }: { location: SavedLocation }) {
  const theme = useTheme();
  const { t, language } = useLanguage();
  const insets = useSafeAreaInsets();
  const [filter, setFilter] = useState<'all' | 'jumuah'>('all');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [locationFailed, setLocationFailed] = useState(false);
  const jumuahOnly = filter === 'jumuah';
  const fixes = useSettings((state) => state.mosqueFixes);

  // Distances should be from where the person is now.
  useEffect(() => {
    if (useSettings.getState().location?.source === 'gps') void refreshDeviceLocation({ prompt: false });
  }, []);

  const mosques = useMemo(
    () => nearestMosques(location, { limit: MAX_RESULTS, maxKm: MAX_KM, jumuahOnly, fixes }),
    [location, jumuahOnly, fixes],
  );
  const selected = mosques.find((mosque) => mosque.id === selectedId) ?? mosques[0] ?? null;

  const nameOf = (mosque: NearbyMosque) =>
    (language === 'ar' ? mosque.name || mosque.nameEn : mosque.nameEn || mosque.name) || t.mosques.unnamed;
  const distanceOf = (km: number) =>
    km < 1
      ? t.mosques.meters(localizeDigits(Math.max(10, Math.round(km * 100) * 10), language))
      : t.mosques.kilometers(localizeDigits(km.toFixed(1), language));

  const correct = (mosque: NearbyMosque, jumuah: boolean | null) => {
    useSettings.getState().update({ mosqueFixes: withFix(fixes, mosque, jumuah) });
    // Keeps the card on this mosque.
    setSelectedId(mosque.id);
  };

  const useMyLocation = async () => {
    setLocationFailed((await refreshDeviceLocation({ prompt: true })) !== 'ok');
  };

  return (
    <View style={[styles.page, { backgroundColor: theme.background }]}>
      <View style={styles.map}>
        <MosqueMap origin={location} mosques={mosques} selected={selected} onSelect={setSelectedId} />
      </View>

      <FlatList
        style={styles.list}
        data={mosques}
        keyExtractor={(mosque) => String(mosque.id)}
        contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.xl }]}
        ListHeaderComponent={
          <View style={styles.header}>
            <Segmented
              value={filter}
              onChange={(value) => {
                setFilter(value);
                setSelectedId(null);
              }}
              options={[
                { value: 'all', label: t.mosques.all },
                { value: 'jumuah', label: t.mosques.jumuah },
              ]}
            />
            <Txt variant="caption" muted>
              {t.mosques.jumuahNote}
            </Txt>
            {location.source === 'city' ? (
              <>
                <Txt variant="caption" muted>
                  {t.mosques.cityNote}
                </Txt>
                <Button kind="secondary" icon="navigate-outline" label={t.mosques.useLocation} onPress={() => void useMyLocation()} />
                {locationFailed ? <Txt variant="caption">{t.mosques.locationFailed}</Txt> : null}
              </>
            ) : null}
            {selected ? (
              <Card style={styles.selected}>
                <Txt variant="heading">{nameOf(selected)}</Txt>
                <Txt muted>
                  {distanceOf(selected.km)}
                  {selected.jumuah ? ` · ${t.mosques.jumuahBadge}` : ''}
                </Txt>
                <Button icon="navigate" label={t.mosques.directions} onPress={() => open(directionsUrl(selected))} />
                {selected.corrected ? (
                  <>
                    <Txt variant="caption" muted>
                      {t.mosques.corrected}
                    </Txt>
                    <Button kind="secondary" icon="arrow-undo-outline" label={t.mosques.undo} onPress={() => correct(selected, null)} />
                    <Button kind="secondary" icon="create-outline" label={t.mosques.report} onPress={() => open(mapNoteUrl(selected))} />
                  </>
                ) : (
                  <Button
                    kind="secondary"
                    icon="create-outline"
                    label={selected.jumuah ? t.mosques.markNotJumuah : t.mosques.markJumuah}
                    onPress={() => correct(selected, !selected.jumuah)}
                  />
                )}
              </Card>
            ) : (
              <Txt muted>{t.mosques.empty}</Txt>
            )}
            <Button kind="secondary" icon="search-outline" label={t.mosques.search} onPress={() => open(searchUrl(jumuahOnly))} />
          </View>
        }
        renderItem={({ item }) => (
          <Pressable
            onPress={() => setSelectedId(item.id)}
            accessibilityRole="button"
            accessibilityState={{ selected: item.id === selected?.id }}
            style={[
              styles.row,
              { backgroundColor: item.id === selected?.id ? theme.accentSoft : theme.surface, borderColor: theme.border },
            ]}>
            <View style={[styles.dot, { backgroundColor: item.jumuah ? '#17735F' : '#9A6B00' }]} />
            <Txt style={styles.name} numberOfLines={2}>
              {nameOf(item)}
            </Txt>
            <Txt muted>{distanceOf(item.km)}</Txt>
            <Pressable
              onPress={() => open(directionsUrl(item))}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`${t.mosques.directions}: ${nameOf(item)}`}>
              <Ionicons name="navigate-circle-outline" size={28} color={theme.accent} />
            </Pressable>
          </Pressable>
        )}
        ListFooterComponent={
          <Txt variant="caption" muted style={styles.source}>
            {t.mosques.source(localizeDigits(loadMosques().updated, language))}
          </Txt>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  map: { height: '42%' },
  list: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.sm },
  header: { gap: spacing.md, marginBottom: spacing.sm },
  selected: { padding: spacing.lg, gap: spacing.sm },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radius.sm,
    borderWidth: StyleSheet.hairlineWidth,
  },
  dot: { width: 10, height: 10, borderRadius: 5 },
  name: { flex: 1 },
  source: { marginTop: spacing.md, textAlign: 'center' },
});
