import Ionicons from '@expo/vector-icons/Ionicons';
import * as DocumentPicker from 'expo-document-picker';
import { useFocusEffect } from 'expo-router';
import { Fragment, useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, StyleSheet, View } from 'react-native';

import { Button, Card, Divider, SwitchRow, Txt } from '@/components/ui';
import { useLanguage } from '@/i18n/language';
import {
  adhanOptions,
  DEFAULT_ADHAN,
  DEFAULT_FAJR_ADHAN,
  findAdhan,
  SAME_AS_OTHERS,
  type Adhan,
} from '@/lib/adhan';
import { removeAdhanChannel } from '@/lib/notifications';
import { useSettings } from '@/store/settings';
import { spacing, useTheme } from '@/theme';
import Player from '../../modules/prayer-widget/adhan';

/** Which recording is being previewed. One plays at a time. */
function usePreview() {
  const [playing, setPlaying] = useState<string | null>(null);

  const stop = useCallback(() => {
    Player?.stop();
    setPlaying(null);
  }, []);

  // Leaving the screen ends the preview.
  useFocusEffect(useCallback(() => stop, [stop]));
  useEffect(() => stop, [stop]);

  useEffect(() => {
    if (!playing) return;
    const timer = setInterval(() => {
      if (!Player?.isPlaying()) setPlaying(null);
    }, 500);
    return () => clearInterval(timer);
  }, [playing]);

  /** False when the recording cannot be played. */
  const toggle = (adhan: Adhan) => {
    if (playing === adhan.id) {
      stop();
      return true;
    }
    const started = Player?.play(adhan.sound) ?? false;
    setPlaying(started ? adhan.id : null);
    return started;
  };

  return { playing, stop, toggle };
}

/** Chooses the adhan for the alerts, previews recordings and adds ones saved on the phone. */
export function AdhanPicker() {
  const theme = useTheme();
  const { t, language } = useLanguage();
  const alerts = useSettings((state) => state.alerts);
  const custom = useSettings((state) => state.customAdhans);
  const { playing, stop, toggle } = usePreview();
  const [busy, setBusy] = useState(false);

  if (!Player) return null;

  const { update, updateAlerts } = useSettings.getState();
  const separateFajr = alerts.fajrAdhanId !== SAME_AS_OTHERS;

  const preview = (adhan: Adhan) => {
    if (!toggle(adhan)) Alert.alert(t.notifications.sound, t.notifications.playFailed);
  };

  const add = async () => {
    stop();
    setBusy(true);
    try {
      const picked = await DocumentPicker.getDocumentAsync({ type: 'audio/*', copyToCacheDirectory: true });
      const file = picked.assets?.[0];
      if (!file) return;
      const id = `custom-${Date.now()}`;
      const extension = /\.[a-z0-9]{2,5}$/i.exec(file.name)?.[0] ?? '.mp3';
      const uri = await Player?.importSound(file.uri, `prayer-${id}${extension}`, file.mimeType ?? 'audio/mpeg');
      if (!uri) {
        Alert.alert(t.notifications.sound, t.notifications.importFailed);
        return;
      }
      const name = file.name.replace(/\.[a-z0-9]{2,5}$/i, '');
      update({ customAdhans: [...useSettings.getState().customAdhans, { id, name, uri }] });
      updateAlerts({ adhanId: id });
    } catch {
      Alert.alert(t.notifications.sound, t.notifications.importFailed);
    } finally {
      setBusy(false);
    }
  };

  const remove = (adhan: Adhan) => {
    Alert.alert(adhan.title[language], t.notifications.removeConfirm, [
      { text: t.common.cancel, style: 'cancel' },
      {
        text: t.notifications.remove,
        style: 'destructive',
        onPress: () => {
          stop();
          Player?.deleteSound(adhan.sound);
          void removeAdhanChannel(adhan.channelId);
          const state = useSettings.getState();
          state.update({ customAdhans: state.customAdhans.filter((entry) => entry.id !== adhan.id) });
          state.updateAlerts({
            adhanId: state.alerts.adhanId === adhan.id ? DEFAULT_ADHAN : state.alerts.adhanId,
            fajrAdhanId: state.alerts.fajrAdhanId === adhan.id ? DEFAULT_FAJR_ADHAN : state.alerts.fajrAdhanId,
          });
        },
      },
    ]);
  };

  const list = (options: Adhan[], selected: string, choose: (id: string) => void) => (
    <Card>
      {options.map((adhan, index) => (
        <Fragment key={adhan.id}>
          {index > 0 ? <Divider /> : null}
          <View style={styles.row}>
            <Pressable
              style={styles.choice}
              onPress={() => choose(adhan.id)}
              accessibilityRole="radio"
              accessibilityState={{ selected: adhan.id === selected }}>
              <Ionicons
                name={adhan.id === selected ? 'radio-button-on' : 'radio-button-off'}
                size={22}
                color={theme.accent}
              />
              <View style={styles.label}>
                <Txt>{adhan.title[language]}</Txt>
                {adhan.note || adhan.file === null ? (
                  <Txt variant="caption" muted>
                    {adhan.note?.[language] ?? t.notifications.ownRecording}
                  </Txt>
                ) : null}
              </View>
            </Pressable>
            {adhan.file === null ? (
              <Pressable
                onPress={() => remove(adhan)}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel={`${t.notifications.remove}: ${adhan.title[language]}`}>
                <Ionicons name="trash-outline" size={22} color={theme.danger} />
              </Pressable>
            ) : null}
            <Pressable
              onPress={() => preview(adhan)}
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={`${playing === adhan.id ? t.notifications.stop : t.notifications.listen}: ${adhan.title[language]}`}>
              <Ionicons name={playing === adhan.id ? 'stop-circle' : 'play-circle-outline'} size={34} color={theme.accent} />
            </Pressable>
          </View>
        </Fragment>
      ))}
    </Card>
  );

  return (
    <>
      {list(adhanOptions(false, custom), findAdhan(alerts.adhanId, custom).id, (adhanId) => updateAlerts({ adhanId }))}
      {Player.canImport() ? (
        <>
          <Button kind="secondary" icon="add" label={t.notifications.addOwn} onPress={() => void add()} disabled={busy} />
          <Txt variant="caption" muted>
            {t.notifications.addOwnHint}
          </Txt>
        </>
      ) : null}
      <Card>
        <SwitchRow
          label={t.notifications.fajrDifferent}
          value={separateFajr}
          onChange={(value) => updateAlerts({ fajrAdhanId: value ? DEFAULT_FAJR_ADHAN : SAME_AS_OTHERS })}
        />
      </Card>
      {separateFajr
        ? list(adhanOptions(true, custom), findAdhan(alerts.fajrAdhanId, custom).id, (fajrAdhanId) =>
            updateAlerts({ fajrAdhanId }),
          )
        : null}
      <Txt variant="caption" muted>
        {t.notifications.recordingsNote}
      </Txt>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingEnd: spacing.md },
  choice: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md, padding: spacing.md },
  label: { flex: 1 },
});
