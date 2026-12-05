import { Amiri_400Regular, Amiri_700Bold, useFonts } from '@expo-google-fonts/amiri';
import { DarkTheme, DefaultTheme, LocaleProvider, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect } from 'react';
import { Appearance, Platform } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { useAppSync } from '@/hooks/use-app-sync';
import { syncLayoutDirection } from '@/i18n/direction';
import { useLanguage } from '@/i18n/language';
import { useTheme } from '@/theme';
import { useSettings } from '@/store/settings';

void SplashScreen.preventAutoHideAsync();

export const unstable_settings = { anchor: '(tabs)' };

export default function RootLayout() {
  const theme = useTheme();
  const { t, language, direction } = useLanguage();
  const themeChoice = useSettings((state) => state.theme);
  const [fontsLoaded, fontError] = useFonts({ Amiri_400Regular, Amiri_700Bold });
  // A font failure must not leave the splash screen up forever.
  const ready = fontsLoaded || fontError !== null;

  useAppSync();

  useEffect(() => {
    void syncLayoutDirection(language);
  }, [language]);

  useEffect(() => {
    // Native tabs and system controls follow the in-app theme choice too.
    // The web preview has no such control.
    Appearance.setColorScheme?.(themeChoice === 'system' ? 'unspecified' : themeChoice);
  }, [themeChoice]);

  useEffect(() => {
    void SystemUI.setBackgroundColorAsync(theme.background);
  }, [theme.background]);

  useEffect(() => {
    if (ready) void SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  const base = theme.dark ? DarkTheme : DefaultTheme;

  // The layout follows the app language straight away. Native RTL (`syncLayoutDirection`) needs a
  // reload, and Expo Go resets it on every launch, so the screens do not depend on it.
  // Browsers take the direction as an attribute, not as a style.
  const rootProps =
    Platform.OS === 'web' ? { dir: direction, style: { flex: 1 } } : { style: { flex: 1, direction } };

  return (
    <GestureHandlerRootView {...rootProps}>
      <LocaleProvider direction={direction}>
        <ThemeProvider
          value={{
            ...base,
            colors: {
              ...base.colors,
              primary: theme.accent,
              background: theme.background,
              card: theme.surface,
              text: theme.text,
              border: theme.border,
            },
          }}>
          {/* Mounted before the screens, so a screen with its own style takes precedence. */}
          <StatusBar style={theme.dark ? 'light' : 'dark'} />
          <Stack screenOptions={{ headerBackButtonDisplayMode: 'minimal', headerTintColor: theme.accent }}>
            <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
            <Stack.Screen name="azkar/[category]" options={{ title: t.azkar.title }} />
            <Stack.Screen name="tasbih" options={{ title: t.azkar.tasbih }} />
            <Stack.Screen name="timetable" options={{ title: t.timetable.title }} />
            <Stack.Screen name="ramadan" options={{ title: t.ramadan.title }} />
            <Stack.Screen name="mosques" options={{ title: t.mosques.title }} />
            <Stack.Screen name="location" options={{ title: t.location.title, presentation: 'modal' }} />
            <Stack.Screen name="settings/method" options={{ title: t.settings.method }} />
            <Stack.Screen name="settings/notifications" options={{ title: t.settings.notifications }} />
            <Stack.Screen name="settings/adjustments" options={{ title: t.settings.adjustments }} />
          </Stack>
        </ThemeProvider>
      </LocaleProvider>
    </GestureHandlerRootView>
  );
}
