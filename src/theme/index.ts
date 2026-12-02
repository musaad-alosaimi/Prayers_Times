import { useColorScheme } from 'react-native';

import type { PrayerKey } from '@/lib/prayer-times';
import { useSettings } from '@/store/settings';

const light = {
  dark: false,
  background: '#F6F3EC',
  surface: '#FFFFFF',
  surfaceAlt: '#F0EADB',
  text: '#1D1B16',
  muted: '#6B665A',
  border: '#E5DECC',
  accent: '#9A6B00',
  accentSoft: '#FBF0D2',
  onAccent: '#FFFFFF',
  success: '#17754C',
  successSoft: '#E0F2E9',
  danger: '#B3372C',
};

export type Theme = typeof light;

const dark: Theme = {
  dark: true,
  background: '#0C0F15',
  surface: '#171B24',
  surfaceAlt: '#212734',
  text: '#F4F0E6',
  muted: '#A29D90',
  border: '#2A303D',
  accent: '#EBB53A',
  accentSoft: '#332A14',
  onAccent: '#171204',
  success: '#4FCB93',
  successSoft: '#122E23',
  danger: '#F07C6F',
};

export function useTheme(): Theme {
  const system = useColorScheme();
  const choice = useSettings((state) => state.theme);
  const scheme = choice === 'system' ? system : choice;
  return scheme === 'dark' ? dark : light;
}

/** Sky colours behind the header, following the current prayer period. All carry white text. */
export const SKIES: Record<PrayerKey, readonly [string, string, string]> = {
  fajr: ['#141F3D', '#3E3A6B', '#9A5F6C'],
  sunrise: ['#1F4E86', '#3C77B0', '#B97F58'],
  dhuhr: ['#0E4C80', '#1B6CA8', '#3C8FC0'],
  asr: ['#5C3D0C', '#93641A', '#BC8526'],
  maghrib: ['#2C1A45', '#7A334F', '#B75B3E'],
  isha: ['#05070F', '#101833', '#222E58'],
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 10, md: 16, lg: 22, pill: 999 } as const;
export const ARABIC_FONT = 'Amiri_400Regular';
export const ARABIC_FONT_BOLD = 'Amiri_700Bold';
