import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { Modal, ScrollView, StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Path } from 'react-native-svg';

import { Button, Txt } from '@/components/ui';
import { useLanguage } from '@/i18n/language';
import { radius, spacing, useTheme } from '@/theme';

/** Accuracy has to stay low this long, so the first rough readings of a visit do not open the overlay. */
const OPEN_AFTER_MS = 1500;
/** How long the success message stays up. */
const CLOSE_AFTER_MS = 1200;
const LOOP_MS = 2800;

const WIDTH = 240;
const HEIGHT = 150;
/** Half width and half height of the ∞ the phone travels. */
const REACH_X = 96;
const REACH_Y = 34;

const TRAIL = Array.from({ length: 73 }, (_, index) => {
  const angle = (index / 72) * 2 * Math.PI;
  const x = WIDTH / 2 + REACH_X * Math.sin(angle);
  const y = HEIGHT / 2 + REACH_Y * Math.sin(2 * angle);
  return `${index ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`;
}).join(' ');

/** A phone tracing an ∞, tilting into each loop. */
function FigureEight() {
  const theme = useTheme();
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withRepeat(withTiming(1, { duration: LOOP_MS, easing: Easing.linear }), -1);
    return () => cancelAnimation(progress);
  }, [progress]);

  const motion = useAnimatedStyle(() => {
    const angle = progress.value * 2 * Math.PI;
    return {
      transform: [
        { translateX: REACH_X * Math.sin(angle) },
        { translateY: REACH_Y * Math.sin(2 * angle) },
        { rotate: `${30 * Math.cos(angle)}deg` },
      ],
    };
  });

  return (
    <View style={styles.stage} accessible={false} importantForAccessibility="no-hide-descendants">
      <Svg width={WIDTH} height={HEIGHT} style={StyleSheet.absoluteFill}>
        <Path d={TRAIL} fill="none" stroke={theme.accent} strokeOpacity={0.35} strokeWidth={3} strokeDasharray="2 9" strokeLinecap="round" />
      </Svg>
      <Animated.View style={[styles.phone, { borderColor: theme.accent, backgroundColor: theme.accentSoft }, motion]}>
        <View style={[styles.speaker, { backgroundColor: theme.accent }]} />
      </Animated.View>
    </View>
  );
}

/**
 * Decides when to ask for calibration: once per visit to the screen, when the accuracy stays low.
 * `show` lets the user ask for it again.
 */
export function useCalibrationPrompt(low: boolean, good: boolean) {
  const [focused, setFocused] = useState(false);
  const [visible, setVisible] = useState(false);
  const [asked, setAsked] = useState(false);

  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => {
        setFocused(false);
        setVisible(false);
        setAsked(false);
      };
    }, []),
  );

  useEffect(() => {
    if (!focused || !low || asked) return;
    const timer = setTimeout(() => {
      setVisible(true);
      setAsked(true);
    }, OPEN_AFTER_MS);
    return () => clearTimeout(timer);
  }, [focused, low, asked]);

  const done = visible && good;
  useEffect(() => {
    if (!done) return;
    void Haptics.selectionAsync();
    const timer = setTimeout(() => setVisible(false), CLOSE_AFTER_MS);
    return () => clearTimeout(timer);
  }, [done]);

  const show = useCallback(() => {
    setVisible(true);
    setAsked(true);
  }, []);
  const hide = useCallback(() => setVisible(false), []);

  return { visible, done, show, hide };
}

/** Full-screen request to move the phone in a figure-eight until the compass settles. */
export function CalibrationOverlay({ visible, done, onSkip }: { visible: boolean; done: boolean; onSkip: () => void }) {
  const theme = useTheme();
  const { t } = useLanguage();
  return (
    <Modal visible={visible} transparent animationType="fade" statusBarTranslucent onRequestClose={onSkip}>
      <View style={styles.backdrop}>
        <ScrollView
          style={[styles.sheet, { backgroundColor: theme.surface }]}
          contentContainerStyle={styles.content}
          accessibilityViewIsModal>
          <Txt variant="heading" accessibilityRole="header" style={styles.centered}>
            {t.qibla.calibrateTitle}
          </Txt>
          {done ? (
            <View style={styles.stage}>
              <Ionicons name="checkmark-circle" size={84} color={theme.success} />
            </View>
          ) : (
            <FigureEight />
          )}
          <View accessibilityLiveRegion="polite" style={styles.text}>
            <Txt style={styles.centered}>{done ? t.qibla.calibrated : t.qibla.calibrateBody}</Txt>
            {done ? null : (
              <Txt variant="caption" muted style={styles.centered}>
                {t.qibla.calibrateHint}
              </Txt>
            )}
          </View>
          {done ? null : <Button kind="secondary" label={t.qibla.skip} onPress={onSkip} />}
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  sheet: { flexGrow: 0, width: '100%', maxWidth: 360, borderRadius: radius.md },
  content: { padding: spacing.xl, gap: spacing.lg },
  stage: { width: WIDTH, height: HEIGHT, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
  phone: { width: 38, height: 66, borderRadius: 9, borderWidth: 3, alignItems: 'center', paddingTop: 4 },
  speaker: { width: 12, height: 3, borderRadius: 2 },
  text: { gap: spacing.sm },
  centered: { textAlign: 'center' },
});
