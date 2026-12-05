import { LinearGradient } from 'expo-linear-gradient';
import type { ReactNode } from 'react';
import { StyleSheet, useWindowDimensions, View, type StyleProp, type ViewStyle } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';

import type { PrayerKey } from '@/lib/prayer-times';
import { SKIES } from '@/theme';

// Fixed star field, as [x%, y%, radius].
const STARS: [number, number, number][] = [
  [8, 14, 1.2], [17, 38, 0.8], [26, 9, 0.9], [34, 27, 1.3], [47, 6, 0.8], [58, 33, 0.7],
  [66, 13, 1.1], [74, 41, 0.9], [83, 22, 0.8], [91, 8, 1.3], [94, 35, 0.7], [4, 52, 0.7],
];

// A mosque skyline drawn on a 314 x 72 canvas.
// Minarets keep a round cap wider than the tower and a balcony far below it: a thin tip above a
// flat bar reads as a cross.
const minaret = (x: number) =>
  `M${x - 4.5} 58V36H${x + 4.5}V58Z` +
  `M${x - 7.5} 33H${x + 7.5}L${x + 4.5} 38H${x - 4.5}Z` +
  `M${x - 3.5} 34V20H${x + 3.5}V34Z` +
  `M${x - 3.5} 21C${x - 9} 15 ${x - 2} 12 ${x} 5C${x + 2} 12 ${x + 9} 15 ${x + 3.5} 21Z`;

const dome = (x: number, half: number, base: number, top: number) =>
  `M${x - half} 58V${base}C${x - half} ${top + (base - top) * 0.45} ${x - half / 2} ${top + (base - top) * 0.3} ${x} ${top}` +
  `C${x + half / 2} ${top + (base - top) * 0.3} ${x + half} ${top + (base - top) * 0.45} ${x + half} ${base}V58Z`;

const SKYLINE = [
  'M0 57H314V72H0Z',
  dome(24, 14, 49, 35),
  minaret(60),
  'M96 58V49H218V58Z',
  dome(111, 15, 49, 33),
  dome(203, 15, 49, 33),
  dome(157, 30, 42, 15),
  // Finial and crescent on the main dome.
  'M156.4 16V10H157.6V16Z',
  'M159 3.2A3.8 3.8 0 1 0 159 9.8A3.1 3.1 0 1 1 159 3.2Z',
  minaret(254),
  dome(290, 14, 49, 35),
].join('');

export function Skyline({ opacity = 0.16 }: { opacity?: number }) {
  const { width } = useWindowDimensions();
  // Fills a phone edge to edge; stays centred and modest on wider screens.
  const height = Math.min((width * 72) / 314, 110);
  return (
    <Svg width="100%" height={height} viewBox="0 0 314 72" preserveAspectRatio="xMidYMax meet">
      <Path d={SKYLINE} fill="#000000" fillOpacity={opacity * 1.6} />
    </Svg>
  );
}

export function Sky({
  period,
  children,
  style,
  skylineDrop = 0,
}: {
  period: PrayerKey;
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  /** Sinks the skyline below the edge, so it stays clear of text in a short header. */
  skylineDrop?: number;
}) {
  const night = period === 'isha' || period === 'fajr';
  return (
    <LinearGradient colors={SKIES[period]} style={[styles.sky, style]}>
      {night ? (
        <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" pointerEvents="none">
          {STARS.map(([x, y, r]) => (
            <Circle key={`${x}-${y}`} cx={`${x}%`} cy={`${y}%`} r={r} fill="#FFFFFF" fillOpacity={0.65} />
          ))}
        </Svg>
      ) : null}
      <View style={[styles.skyline, { bottom: -skylineDrop }]} pointerEvents="none">
        <Skyline />
      </View>
      {children}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  sky: { overflow: 'hidden' },
  skyline: { position: 'absolute', start: 0, end: 0 },
});
