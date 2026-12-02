import { router } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Sky } from '@/components/sky';
import { Button } from '@/components/ui';
import { useLanguage } from '@/i18n/language';
import { refreshDeviceLocation, type RefreshResult } from '@/lib/location';
import { spacing } from '@/theme';

/** Shown until a location is known. Every outcome leaves the user with a way forward. */
export function Welcome() {
  const { t } = useLanguage();
  const insets = useSafeAreaInsets();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<Exclude<RefreshResult, 'ok'> | null>(null);

  const locate = async () => {
    setBusy(true);
    setProblem(null);
    const result = await refreshDeviceLocation({ prompt: true });
    setBusy(false);
    if (result !== 'ok') setProblem(result);
  };

  return (
    <Sky period="isha" style={{ flex: 1 }}>
      <ScrollView
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={[styles.content, { paddingTop: insets.top, paddingBottom: insets.bottom + 110 }]}>
        <Text style={styles.title}>{t.location.welcomeTitle}</Text>
        <Text style={styles.body}>{t.location.welcomeBody}</Text>

        <View style={styles.actions}>
          {busy ? (
            <View style={styles.busy}>
              <ActivityIndicator color="#FFFFFF" />
              <Text style={styles.body}>{t.location.locating}</Text>
            </View>
          ) : (
            <Button icon="navigate" label={t.location.useMyLocation} onPress={locate} />
          )}
          <Button
            kind="secondary"
            icon="business-outline"
            label={t.location.chooseCity}
            onPress={() => router.push('/location')}
          />
        </View>

        {problem ? (
          <View style={styles.problem} accessibilityLiveRegion="polite">
            <Text style={styles.body}>{problem === 'denied' ? t.location.denied : t.location.unavailable}</Text>
            {problem === 'denied' ? (
              <Pressable accessibilityRole="button" onPress={() => void Linking.openSettings()}>
                <Text style={styles.link}>{t.location.openSettings}</Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}
      </ScrollView>
    </Sky>
  );
}

const styles = StyleSheet.create({
  content: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: spacing.xl, gap: spacing.lg },
  title: { color: '#FFFFFF', fontSize: 36, lineHeight: 52, fontWeight: '700', textAlign: 'center' },
  body: { color: '#E6E9F5', fontSize: 16, lineHeight: 25, textAlign: 'center' },
  actions: { gap: spacing.md, marginTop: spacing.lg },
  busy: { gap: spacing.sm, minHeight: 50, alignItems: 'center', justifyContent: 'center' },
  problem: { gap: spacing.sm, backgroundColor: '#FFFFFF1A', padding: spacing.lg, borderRadius: 16 },
  link: { color: '#FFD879', fontWeight: '700', textAlign: 'center', paddingVertical: spacing.sm },
});
