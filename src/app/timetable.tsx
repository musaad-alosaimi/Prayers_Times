import { Redirect } from 'expo-router';
import { useMemo } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Txt } from '@/components/ui';
import { useLanguage } from '@/i18n/language';
import { addDays, civilDateOf, dateKey, weekdayOf } from '@/lib/civil-date';
import { localizeDigits, splitTime } from '@/lib/format';
import { toHijri } from '@/lib/hijri';
import { computeDay, PRAYER_KEYS } from '@/lib/prayer-times';
import { useSettings, type SavedLocation } from '@/store/settings';
import { spacing, useTheme } from '@/theme';

const DAYS = 30;

export default function TimetableScreen() {
  const location = useSettings((state) => state.location);
  return location ? <Timetable location={location} /> : <Redirect href="/location" />;
}

function Timetable({ location }: { location: SavedLocation }) {
  const theme = useTheme();
  const { t, language } = useLanguage();
  const insets = useSafeAreaInsets();
  const calc = useSettings((state) => state.calc);
  const clock = useSettings((state) => state.clock);
  const hijriOffset = useSettings((state) => state.hijriOffset);

  const rows = useMemo(() => {
    const start = civilDateOf(new Date(), location.timeZone);
    return Array.from({ length: DAYS }, (_, index) => computeDay(addDays(start, index), location, calc));
  }, [location, calc]);

  const cell = (text: string, key: string, bold = false) => (
    <Txt key={key} numberOfLines={1} adjustsFontSizeToFit style={[styles.cell, bold && styles.bold]}>
      {text}
    </Txt>
  );

  return (
    <FlatList
      style={{ backgroundColor: theme.background }}
      contentInsetAdjustmentBehavior="automatic"
      contentContainerStyle={{ paddingBottom: insets.bottom + spacing.xl }}
      data={rows}
      keyExtractor={(day) => dateKey(day.date)}
      stickyHeaderIndices={[0]}
      ListHeaderComponent={
        <View style={[styles.row, { backgroundColor: theme.surfaceAlt }]}>
          <Txt variant="caption" style={[styles.date, styles.bold]}>
            {t.timetable.date}
          </Txt>
          {PRAYER_KEYS.map((key) => cell(t.prayers[key], key, true))}
        </View>
      }
      renderItem={({ item, index }) => {
        const hijri = toHijri(item.date, hijriOffset);
        const friday = weekdayOf(item.date) === 5;
        const background = index === 0 ? theme.accentSoft : index % 2 ? theme.surface : theme.background;
        return (
          <View style={[styles.row, { backgroundColor: background }]}>
            <View style={styles.date}>
              <Txt variant="label" numberOfLines={1} style={friday && { color: theme.accent }}>
                {localizeDigits(`${item.date.day}/${item.date.month}`, language)}
              </Txt>
              <Txt variant="caption" muted numberOfLines={1} adjustsFontSizeToFit>
                {localizeDigits(`${hijri.day}/${hijri.month}`, language)} {t.hijriEra}
              </Txt>
            </View>
            {PRAYER_KEYS.map((key) =>
              // AM and PM are left out: the columns already imply them.
              cell(splitTime(item.times[key], { timeZone: location.timeZone, clock, language }).clock, key),
            )}
          </View>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: spacing.sm, paddingVertical: spacing.sm },
  date: { width: 58 },
  cell: { flex: 1, textAlign: 'center', fontSize: 13, fontVariant: ['tabular-nums'] },
  bold: { fontWeight: '700', fontSize: 12 },
});
