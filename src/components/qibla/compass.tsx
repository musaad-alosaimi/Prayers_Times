import { useEffect, useRef } from 'react';
import { Platform, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';

import { useLanguage } from '@/i18n/language';
import { shortestTurn } from '@/lib/qibla';
import { useTheme } from '@/theme';

const CENTER = 160;
const TICKS = Array.from({ length: 72 }, (_, index) => index * 5);
/** North, east, south, west. */
const CARDINALS = { en: ['N', 'E', 'S', 'W'], ar: ['شمال', 'شرق', 'جنوب', 'غرب'] } as const;
// Distance of the direction names from the centre, on the 320 unit dial: inside the ticks, outside the Kaaba.
const LABEL_RADIUS = 114;
const LABEL_WIDTH = 52;
const LABEL_HEIGHT = 24;

/** A direction name that rides on the turning card but always reads level. */
function Cardinal({
  index,
  name,
  size,
  rotation,
}: {
  index: number;
  name: string;
  size: number;
  rotation: SharedValue<number>;
}) {
  const theme = useTheme();
  const { language, direction } = useLanguage();
  const level = useAnimatedStyle(() => ({ transform: [{ rotate: `${-rotation.value}deg` }] }));
  const angle = (index * Math.PI) / 2;
  const radius = (size * LABEL_RADIUS) / 320;
  return (
    <Animated.View
      style={[
        styles.cardinal,
        {
          left: size / 2 + radius * Math.sin(angle) - LABEL_WIDTH / 2,
          top: size / 2 - radius * Math.cos(angle) - LABEL_HEIGHT / 2,
        },
        level,
      ]}>
      <Text
        allowFontScaling={false}
        numberOfLines={1}
        style={[
          language === 'ar' ? styles.word : styles.letter,
          { color: index === 0 ? theme.danger : theme.text, writingDirection: direction },
        ]}>
        {name}
      </Text>
    </Animated.View>
  );
}

/** A compass card that turns with the phone. The fixed pointer at the top is where the phone faces. */
export function Compass({
  size,
  heading,
  qibla,
  aligned,
}: {
  size: number;
  heading: number;
  qibla: number;
  aligned: boolean;
}) {
  const theme = useTheme();
  const { language } = useLanguage();
  const rotation = useSharedValue(-heading);
  const target = useRef(-heading);

  useEffect(() => {
    // Accumulate the shortest turn so crossing north never spins the dial the long way.
    target.current += shortestTurn(target.current, -heading);
    rotation.value = withTiming(target.current, { duration: 160 });
  }, [heading, rotation]);

  const dialStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${rotation.value}deg` }] }));
  const ring = aligned ? theme.success : theme.accent;

  return (
    <View style={{ width: size, height: size + 18, alignItems: 'center' }}>
      <Svg width={26} height={18} viewBox="0 0 26 18" style={styles.pointer}>
        <Path d="M13 18 0 0h26Z" fill={ring} />
      </Svg>
      {/* Compass points are physical: east stays on the right in a right-to-left layout. */}
      <Animated.View style={[styles.dial, { width: size, height: size }, dialStyle]}>
        <Svg width={size} height={size} viewBox="0 0 320 320">
          <Circle cx={CENTER} cy={CENTER} r={156} fill={theme.surface} stroke={ring} strokeWidth={aligned ? 7 : 3} />
          {TICKS.map((angle) => {
            const major = angle % 30 === 0;
            return (
              <Line
                key={angle}
                x1={CENTER}
                y1={12}
                x2={CENTER}
                y2={major ? 27 : 19}
                stroke={major ? theme.text : theme.muted}
                strokeOpacity={major ? 0.8 : 0.4}
                strokeWidth={major ? 2 : 1}
                transform={`rotate(${angle} ${CENTER} ${CENTER})`}
              />
            );
          })}
          <G transform={`rotate(${qibla} ${CENTER} ${CENTER})`}>
            <Line x1={CENTER} y1={CENTER} x2={CENTER} y2={118} stroke={ring} strokeWidth={5} strokeLinecap="round" />
            <Path d={`M${CENTER} 102 149 122h22Z`} fill={ring} />
            {/* The Kaaba */}
            <Rect x={141} y={66} width={38} height={36} rx={4} fill="#15130F" stroke={ring} strokeWidth={2} />
            <Rect x={141} y={74} width={38} height={6} fill="#E5B13A" />
            <Rect x={156} y={87} width={8} height={15} fill="#E5B13A" />
          </G>
          <Circle cx={CENTER} cy={CENTER} r={11} fill={ring} />
          <Circle cx={CENTER} cy={CENTER} r={4} fill={theme.surface} />
        </Svg>
        {CARDINALS[language].map((name, index) => (
          <Cardinal key={name} index={index} name={name} size={size} rotation={rotation} />
        ))}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  pointer: { marginBottom: -2, zIndex: 1 },
  // Browsers reject this style, and there `left` is never mirrored anyway.
  dial: Platform.OS === 'web' ? {} : { direction: 'ltr' },
  cardinal: {
    position: 'absolute',
    width: LABEL_WIDTH,
    height: LABEL_HEIGHT,
    alignItems: 'center',
    justifyContent: 'center',
  },
  word: { fontSize: 12.5, fontWeight: '700' },
  letter: { fontSize: 17, fontWeight: '700' },
});
