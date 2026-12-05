import type { CameraRef } from '@maplibre/maplibre-react-native';
import { isRunningInExpoGo } from 'expo';
import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Txt } from '@/components/ui';
import { useLanguage } from '@/i18n/language';
import type { NearbyMosque } from '@/lib/mosques';
import { spacing, useTheme } from '@/theme';

/** Free vector map of OpenStreetMap data. No key and no account. */
const MAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty';
const ZOOM = 14;

/** Loaded only where the native code exists: importing it in Expo Go throws. */
function loadLibrary(): typeof import('@maplibre/maplibre-react-native') | null {
  if (isRunningInExpoGo()) return null;
  return require('@maplibre/maplibre-react-native') as typeof import('@maplibre/maplibre-react-native');
}

type Position = { latitude: number; longitude: number };

export function MosqueMap({
  origin,
  mosques,
  selected,
  onSelect,
}: {
  origin: Position;
  mosques: NearbyMosque[];
  selected: NearbyMosque | null;
  onSelect: (id: number) => void;
}) {
  const theme = useTheme();
  const { t } = useLanguage();
  const camera = useRef<CameraRef>(null);
  const [failed, setFailed] = useState(false);
  const library = loadLibrary();

  const points = useMemo<GeoJSON.FeatureCollection>(
    () => ({
      type: 'FeatureCollection',
      features: mosques.map((mosque) => ({
        type: 'Feature',
        properties: { id: mosque.id, jumuah: mosque.jumuah },
        geometry: { type: 'Point', coordinates: [mosque.longitude, mosque.latitude] },
      })),
    }),
    [mosques],
  );

  const selectedId = selected?.id;
  useEffect(() => {
    if (selected) camera.current?.easeTo({ center: [selected.longitude, selected.latitude], duration: 500 });
    // Only a new choice moves the map, not a recalculated distance.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId]);

  useEffect(() => {
    camera.current?.easeTo({ center: [origin.longitude, origin.latitude], zoom: ZOOM, duration: 500 });
  }, [origin.latitude, origin.longitude]);

  if (!library) {
    return (
      <View style={[styles.fill, styles.message, { backgroundColor: theme.surfaceAlt }]}>
        <Txt muted style={styles.centred}>
          {t.mosques.mapUnavailable}
        </Txt>
      </View>
    );
  }
  const { Camera, GeoJSONSource, Layer, Map } = library;

  return (
    <View style={styles.fill}>
      <Map
        style={styles.fill}
        mapStyle={MAP_STYLE}
        // A texture view clips and scrolls correctly inside other views on Android.
        androidView="texture"
        logo={false}
        attribution
        touchPitch={false}
        onDidFailLoadingMap={() => setFailed(true)}
        onDidFinishLoadingMap={() => setFailed(false)}>
        <Camera ref={camera} initialViewState={{ center: [origin.longitude, origin.latitude], zoom: ZOOM }} />
        <GeoJSONSource
          id="mosques"
          data={points}
          hitbox={{ top: 16, bottom: 16, left: 16, right: 16 }}
          onPress={(event) => {
            const id = event.nativeEvent.features[0]?.properties?.id;
            if (typeof id === 'number') onSelect(id);
          }}>
          <Layer
            id="mosque-points"
            type="circle"
            paint={{
              'circle-radius': ['case', ['==', ['get', 'id'], selectedId ?? -1], 13, 8],
              'circle-color': ['case', ['get', 'jumuah'], '#17735F', '#9A6B00'],
              'circle-stroke-color': '#FFFFFF',
              'circle-stroke-width': 2,
            }}
          />
        </GeoJSONSource>
        <GeoJSONSource
          id="origin"
          data={{ type: 'Point', coordinates: [origin.longitude, origin.latitude] }}>
          <Layer
            id="origin-point"
            type="circle"
            paint={{
              'circle-radius': 7,
              'circle-color': '#2563EB',
              'circle-stroke-color': '#FFFFFF',
              'circle-stroke-width': 3,
            }}
          />
        </GeoJSONSource>
      </Map>
      {failed ? (
        <View style={[styles.banner, { backgroundColor: theme.surface }]}>
          <Txt variant="caption">{t.mosques.mapOffline}</Txt>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  message: { alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  centred: { textAlign: 'center' },
  banner: { position: 'absolute', top: spacing.sm, alignSelf: 'center', padding: spacing.sm, borderRadius: 8 },
});
