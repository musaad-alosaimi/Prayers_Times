import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';

import { CalibrationOverlay, useCalibrationPrompt } from '@/components/qibla/calibration';
import { Compass } from '@/components/qibla/compass';
import { Button, Card, Chevron, Divider, Row, Screen, Txt } from '@/components/ui';
import { useHeading } from '@/hooks/use-heading';
import { useLanguage } from '@/i18n/language';
import { localizeDigits } from '@/lib/format';
import { distanceToKaabaKm, isCompassReliable, qiblaBearing, shortestTurn } from '@/lib/qibla';
import { useSettings, type SavedLocation } from '@/store/settings';
import { radius, spacing, useTheme } from '@/theme';

const ALIGNED_DEGREES = 4;

export default function QiblaScreen() {
  const location = useSettings((state) => state.location);
  const { t } = useLanguage();
  if (!location) {
    return (
      <Screen tab title={t.qibla.title}>
        <Txt muted>{t.location.welcomeBody}</Txt>
        <Button icon="location" label={t.location.title} onPress={() => router.push('/location')} />
      </Screen>
    );
  }
  return <Qibla location={location} />;
}

function Qibla({ location }: { location: SavedLocation }) {
  const theme = useTheme();
  const { t, language } = useLanguage();
  const { width } = useWindowDimensions();
  const reading = useHeading();

  const bearing = qiblaBearing(location.latitude, location.longitude);
  const distance = distanceToKaabaKm(location.latitude, location.longitude);
  const ready = reading.status === 'ready';
  const heading = ready ? reading.heading : 0;
  const turn = shortestTurn(heading, bearing);
  const reliable = ready && isCompassReliable(reading.accuracy);
  const low = ready && !reliable;
  const facing = ready && Math.abs(turn) <= ALIGNED_DEGREES;
  const aligned = facing && reliable;
  const calibration = useCalibrationPrompt(low, reliable);

  const wasAligned = useRef(false);
  useEffect(() => {
    if (aligned && !wasAligned.current) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
    wasAligned.current = aligned;
  }, [aligned]);

  const degrees = (value: number) => localizeDigits(`${Math.round(value) % 360}°`, language);

  let status = t.qibla.holdFlat;
  if (reading.status === 'unavailable') status = t.qibla.unavailable;
  else if (aligned) status = t.qibla.aligned;
  else if (facing) status = t.qibla.confirm;
  else if (ready) status = `${turn > 0 ? t.qibla.turnRight : t.qibla.turnLeft} ${degrees(Math.abs(turn))}`;

  const warning = !ready ? null : low ? t.qibla.calibrate : !reading.isTrueNorth ? t.qibla.magnetic : null;

  return (
    <Screen tab title={t.qibla.title}>
      <View
        style={[styles.status, { backgroundColor: aligned ? theme.successSoft : theme.accentSoft }]}
        accessibilityLiveRegion="polite">
        {aligned ? <Ionicons name="checkmark-circle" size={20} color={theme.success} /> : null}
        <Txt variant={reading.status === 'unavailable' ? 'body' : 'heading'} style={[styles.statusText, aligned && { color: theme.success }]}>
          {status}
        </Txt>
      </View>

      <View style={styles.dial}>
        <Compass size={Math.min(width - 48, 340)} heading={heading} qibla={bearing} aligned={aligned} />
      </View>

      {warning ? (
        <Card>
          <Pressable
            style={styles.warning}
            onPress={calibration.show}
            disabled={!low}
            accessibilityRole={low ? 'button' : undefined}>
            <Ionicons name="warning-outline" size={20} color={theme.accent} />
            <Txt variant="caption" style={{ flex: 1 }}>
              {warning}
            </Txt>
            {low ? <Chevron /> : null}
          </Pressable>
        </Card>
      ) : null}

      <Card>
        <Row icon="compass-outline" label={t.qibla.bearing} value={degrees(bearing)} />
        {ready ? (
          <>
            <Divider />
            <Row icon="navigate-outline" label={t.qibla.heading} value={degrees(heading)} />
          </>
        ) : null}
        <Divider />
        <Row
          icon="location-outline"
          label={t.qibla.distance}
          value={localizeDigits(`${Math.round(distance)} ${t.qibla.km}`, language)}
        />
        <Divider />
        <Row icon="map-outline" label={t.settings.location} value={location.name[language]} onPress={() => router.push('/location')} />
      </Card>

      <CalibrationOverlay visible={calibration.visible} done={calibration.done} onSkip={calibration.hide} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  status: {
    flexDirection: 'row',
    gap: spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.md,
    borderRadius: radius.md,
    minHeight: 56,
  },
  statusText: { textAlign: 'center', flexShrink: 1 },
  dial: { alignItems: 'center' },
  warning: { flexDirection: 'row', gap: spacing.md, padding: spacing.md, alignItems: 'center' },
});
