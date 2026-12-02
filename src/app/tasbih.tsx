import * as Haptics from 'expo-haptics';
import { useKeepAwake } from 'expo-keep-awake';
import { Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle } from 'react-native-svg';

import { Button, Screen, Segmented, Txt } from '@/components/ui';
import { useLanguage } from '@/i18n/language';
import { civilDateOf, dateKey } from '@/lib/civil-date';
import { localizeDigits } from '@/lib/format';
import { useProgress } from '@/store/progress';
import { ARABIC_FONT_BOLD, radius, spacing, useTheme } from '@/theme';

const PHRASES = [
  'سُبْحَانَ اللَّهِ',
  'الْحَمْدُ لِلَّهِ',
  'اللَّهُ أَكْبَرُ',
  'لَا إِلَٰهَ إِلَّا اللَّهُ',
  'أَسْتَغْفِرُ اللَّهَ',
  'اللَّهُمَّ صَلِّ عَلَى مُحَمَّدٍ',
];

const SIZE = 260;
const STROKE = 12;
const R = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * R;

export default function TasbihScreen() {
  useKeepAwake();
  const theme = useTheme();
  const { t, language } = useLanguage();
  const { phrase, target, count, day, today } = useProgress((state) => state.tasbih);
  const setTasbih = useProgress((state) => state.setTasbih);

  const currentDay = dateKey(civilDateOf(new Date()));
  const inRound = target === 0 || count === 0 ? count : ((count - 1) % target) + 1;
  const rounds = target === 0 ? 0 : Math.floor(count / target);
  const share = target === 0 ? 0 : inRound / target;
  const num = (value: number) => localizeDigits(value, language);

  const tap = () => {
    useProgress.getState().countTasbih(currentDay);
    if (target > 0 && (count + 1) % target === 0) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } else {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
  };

  return (
    <Screen>
      <View style={styles.phrases}>
        {PHRASES.map((text, index) => {
          const active = index === phrase;
          return (
            <Pressable
              key={text}
              onPress={() => setTasbih({ phrase: index, count: 0 })}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              style={[
                styles.phrase,
                { backgroundColor: active ? theme.accent : theme.surface, borderColor: theme.border },
              ]}>
              <Txt style={[styles.phraseText, { color: active ? theme.onAccent : theme.text }]}>{text}</Txt>
            </Pressable>
          );
        })}
      </View>

      <Pressable
        onPress={tap}
        accessibilityRole="button"
        accessibilityLabel={`${t.azkar.tapToCount}: ${PHRASES[phrase]}`}
        accessibilityValue={{ text: num(inRound) }}
        style={({ pressed }) => [styles.dial, { transform: [{ scale: pressed ? 0.97 : 1 }] }]}>
        <Svg width={SIZE} height={SIZE} style={StyleSheet.absoluteFill}>
          <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} fill={theme.surface} stroke={theme.surfaceAlt} strokeWidth={STROKE} />
          {share > 0 ? (
            <Circle
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={R}
              fill="none"
              stroke={theme.accent}
              strokeWidth={STROKE}
              strokeLinecap="round"
              strokeDasharray={`${CIRCUMFERENCE * share} ${CIRCUMFERENCE}`}
              transform={`rotate(-90 ${SIZE / 2} ${SIZE / 2})`}
            />
          ) : null}
        </Svg>
        <Txt style={styles.count}>{num(inRound)}</Txt>
        <Txt muted>{target === 0 ? t.azkar.tapToCount : `/ ${num(target)}`}</Txt>
      </Pressable>

      <View style={styles.stats}>
        {target === 0 ? null : <Txt variant="label">{t.azkar.rounds(num(rounds))}</Txt>}
        <Txt variant="label" muted>
          {t.azkar.today}: {num(day === currentDay ? today : 0)}
        </Txt>
      </View>

      <Segmented
        value={target}
        onChange={(value) => setTasbih({ target: value, count: 0 })}
        options={[
          { value: 33, label: num(33) },
          { value: 100, label: num(100) },
          { value: 0, label: t.azkar.free },
        ]}
      />
      <Button kind="secondary" icon="refresh" label={t.common.reset} onPress={() => setTasbih({ count: 0 })} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  phrases: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, justifyContent: 'center' },
  phrase: { paddingHorizontal: spacing.md, paddingVertical: 4, borderRadius: radius.pill, borderWidth: StyleSheet.hairlineWidth },
  phraseText: { fontFamily: ARABIC_FONT_BOLD, fontSize: 17, lineHeight: 32, writingDirection: 'rtl' },
  dial: { width: SIZE, height: SIZE, alignSelf: 'center', alignItems: 'center', justifyContent: 'center' },
  count: { fontSize: 76, lineHeight: 90, fontWeight: '200', fontVariant: ['tabular-nums'] },
  stats: { flexDirection: 'row', justifyContent: 'center', gap: spacing.xl },
});
