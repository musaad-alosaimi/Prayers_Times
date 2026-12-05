import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router/js-tabs';
import type { ColorValue } from 'react-native';

import type { IconName } from '@/components/ui';
import { useLanguage } from '@/i18n/language';
import { useTheme } from '@/theme';

const icon =
  (name: IconName) =>
  ({ color }: { color: ColorValue }) => <Ionicons name={name} size={22} color={color as string} />;

/** Browser preview only: a bottom bar like the phone's, so it does not cover the header. */
export default function TabsLayout() {
  const theme = useTheme();
  const { t } = useLanguage();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: theme.accent,
        tabBarInactiveTintColor: theme.muted,
        tabBarLabelPosition: 'below-icon',
        tabBarStyle: { height: 62, backgroundColor: theme.surface, borderTopColor: theme.border },
      }}>
      <Tabs.Screen name="index" options={{ title: t.tabs.prayers, tabBarIcon: icon('time-outline') }} />
      <Tabs.Screen name="qibla" options={{ title: t.tabs.qibla, tabBarIcon: icon('compass-outline') }} />
      <Tabs.Screen name="azkar" options={{ title: t.tabs.azkar, tabBarIcon: icon('book-outline') }} />
      <Tabs.Screen name="settings" options={{ title: t.tabs.settings, tabBarIcon: icon('settings-outline') }} />
    </Tabs>
  );
}
