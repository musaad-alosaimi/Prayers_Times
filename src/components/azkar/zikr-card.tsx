import Ionicons from '@expo/vector-icons/Ionicons';
import { memo, useState } from 'react';
import { Pressable, Share, StyleSheet, View } from 'react-native';

import { Card, Txt } from '@/components/ui';
import type { Zikr } from '@/data/azkar';
import { useLanguage } from '@/i18n/language';
import { localizeDigits } from '@/lib/format';
import { useSettings } from '@/store/settings';
import { ARABIC_FONT, radius, spacing, useTheme } from '@/theme';

export const ZikrCard = memo(function ZikrCard({
  zikr,
  position,
  done,
  onCount,
}: {
  zikr: Zikr;
  position: string;
  done: number;
  onCount: () => void;
}) {
  const theme = useTheme();
  const { t, language } = useLanguage();
  const scale = useSettings((state) => state.azkarScale);
  const showTranslation = useSettings((state) => state.showTranslation);
  const showTransliteration = useSettings((state) => state.showTransliteration);
  const [expanded, setExpanded] = useState(false);

  const complete = done >= zikr.count;
  const source = zikr.source?.[language];
  const virtue = zikr.virtue?.[language];
  const english = language === 'en';
  const counter = localizeDigits(`${done} / ${zikr.count}`, language);

  const share = () => {
    const parts = [zikr.ar, english ? zikr.en : undefined, source];
    void Share.share({ message: parts.filter(Boolean).join('\n\n') });
  };

  return (
    <Card style={[styles.card, complete && { borderColor: theme.success }]}>
      <View style={styles.header}>
        <Txt variant="caption" muted style={{ flex: 1 }}>
          {position}
          {zikr.quran && english ? ` · ${zikr.quran}` : ''}
        </Txt>
        <Pressable onPress={share} hitSlop={10} accessibilityRole="button" accessibilityLabel={t.azkar.share}>
          <Ionicons name="share-outline" size={20} color={theme.muted} />
        </Pressable>
      </View>

      <Pressable onPress={onCount} disabled={complete} style={styles.text}>
        {zikr.note ? (
          <Txt variant="label" style={{ color: theme.accent, textAlign: 'center' }}>
            {zikr.note[language]}
          </Txt>
        ) : null}
        <Txt style={[styles.arabic, { fontSize: 23 * scale, lineHeight: 46 * scale }]}>{zikr.ar}</Txt>
        {english && showTransliteration && zikr.translit ? (
          <Txt style={[styles.latin, { fontSize: 15 * scale, lineHeight: 23 * scale, fontStyle: 'italic' }]}>
            {zikr.translit}
          </Txt>
        ) : null}
        {english && showTranslation && zikr.en ? (
          <Txt muted style={[styles.latin, { fontSize: 15 * scale, lineHeight: 23 * scale }]}>
            {zikr.en}
          </Txt>
        ) : null}
      </Pressable>

      {source || virtue ? (
        <>
          <Pressable
            onPress={() => setExpanded((value) => !value)}
            accessibilityRole="button"
            accessibilityState={{ expanded }}
            style={styles.disclosure}>
            <Txt variant="label" style={{ color: theme.accent }}>
              {t.azkar.details}
            </Txt>
            <Ionicons name={expanded ? 'chevron-up' : 'chevron-down'} size={16} color={theme.accent} />
          </Pressable>
          {expanded ? (
            <View style={[styles.details, { backgroundColor: theme.surfaceAlt }]}>
              {virtue ? (
                <>
                  <Txt variant="label">{t.azkar.virtue}</Txt>
                  <Txt variant="caption">{virtue}</Txt>
                </>
              ) : null}
              {source ? (
                <>
                  <Txt variant="label">{t.azkar.source}</Txt>
                  <Txt variant="caption">{source}</Txt>
                </>
              ) : null}
            </View>
          ) : null}
        </>
      ) : null}

      <Pressable
        onPress={onCount}
        disabled={complete}
        accessibilityRole="button"
        accessibilityLabel={complete ? t.azkar.done : `${t.azkar.tapToCount} ${counter}`}
        style={({ pressed }) => [
          styles.counter,
          { backgroundColor: complete ? theme.successSoft : theme.accentSoft, opacity: pressed ? 0.75 : 1 },
        ]}>
        {complete ? null : (
          <View style={[styles.counterFill, { width: `${(done / zikr.count) * 100}%`, backgroundColor: theme.accent }]} />
        )}
        <Ionicons name={complete ? 'checkmark-circle' : 'finger-print'} size={20} color={complete ? theme.success : theme.accent} />
        <Txt style={[styles.counterText, { color: complete ? theme.success : theme.accent }]}>
          {complete ? t.azkar.done : counter}
        </Txt>
      </Pressable>
    </Card>
  );
});

const styles = StyleSheet.create({
  card: { padding: spacing.lg, gap: spacing.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  text: { gap: spacing.md },
  arabic: { fontFamily: ARABIC_FONT, textAlign: 'center', writingDirection: 'rtl' },
  latin: { textAlign: 'center', writingDirection: 'ltr' },
  disclosure: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 4 },
  details: { padding: spacing.md, borderRadius: radius.sm, gap: spacing.xs },
  counter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    height: 54,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },
  counterFill: { position: 'absolute', start: 0, top: 0, bottom: 0, opacity: 0.22 },
  counterText: { fontSize: 18, fontWeight: '800', fontVariant: ['tabular-nums'] },
});
