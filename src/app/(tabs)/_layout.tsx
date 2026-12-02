import { NativeTabs } from 'expo-router/native-tabs';
import { Platform } from 'react-native';

import { useLanguage } from '@/i18n/language';
import { useTheme } from '@/theme';

export default function TabsLayout() {
  const theme = useTheme();
  const { t, direction } = useLanguage();

  return (
    <NativeTabs
      tintColor={theme.accent}
      backgroundColor={theme.surface}
      indicatorColor={theme.accentSoft}
      labelVisibilityMode="labeled"
      // The tab bar is a system control, so it needs to be told the direction itself.
      unstable_nativeProps={{ direction }}>
      {/* The prayers screen draws its own header under the status bar, so iOS must not inset it too. */}
      <NativeTabs.Trigger name="index" disableAutomaticContentInsets={Platform.OS === 'ios'}>
        <NativeTabs.Trigger.Icon sf={{ default: 'clock', selected: 'clock.fill' }} md="schedule" />
        <NativeTabs.Trigger.Label>{t.tabs.prayers}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="qibla">
        <NativeTabs.Trigger.Icon sf={{ default: 'safari', selected: 'safari.fill' }} md="explore" />
        <NativeTabs.Trigger.Label>{t.tabs.qibla}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="azkar">
        <NativeTabs.Trigger.Icon sf={{ default: 'book', selected: 'book.fill' }} md="menu_book" />
        <NativeTabs.Trigger.Label>{t.tabs.azkar}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="settings">
        <NativeTabs.Trigger.Icon sf={{ default: 'gearshape', selected: 'gearshape.fill' }} md="settings" />
        <NativeTabs.Trigger.Label>{t.tabs.settings}</NativeTabs.Trigger.Label>
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
