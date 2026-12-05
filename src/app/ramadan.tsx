import * as Haptics from 'expo-haptics';
import { Redirect } from 'expo-router';
import { Alert, Linking, StyleSheet, View } from 'react-native';

import { FastingCountdown } from '@/components/ramadan/fasting-countdown';
import { Button, Card, Divider, Row, Screen, Section, Segmented, Txt } from '@/components/ui';
import { useNow } from '@/hooks/use-now';
import { useLanguage } from '@/i18n/language';
import { civilDateOf, dateKey } from '@/lib/civil-date';
import { formatGregorian, formatTime, localizeDigits } from '@/lib/format';
import { enableNotifications } from '@/lib/notifications';
import { computeDay } from '@/lib/prayer-times';
import { getFasting, khatmaToday, QURAN_PAGES, ramadanStatus } from '@/lib/ramadan';
import { useProgress } from '@/store/progress';
import { useSettings, type SavedLocation } from '@/store/settings';
import { spacing, useTheme } from '@/theme';

const IMSAK_CHOICES = [0, 5, 10, 15];
const SUHOOR_CHOICES = [0, 30, 45, 60, 90];

export default function RamadanScreen() {
  const location = useSettings((state) => state.location);
  if (!location) return <Redirect href="/" />;
  return <Ramadan location={location} />;
}

function Ramadan({ location }: { location: SavedLocation }) {
  const { t, language } = useLanguage();
  const now = useNow();
  const calc = useSettings((state) => state.calc);
  const clock = useSettings((state) => state.clock);
  const hijriOffset = useSettings((state) => state.hijriOffset);
  const imsakMinutes = useSettings((state) => state.imsakMinutes);
  const suhoorMinutes = useSettings((state) => state.alerts.suhoorMinutes);

  const today = civilDateOf(now, location.timeZone);
  const status = ramadanStatus(today, hijriOffset);
  const fasting = getFasting(now, location, calc, imsakMinutes, hijriOffset);
  const shownDate = fasting?.date ?? (status.active ? today : status.start);
  const day = computeDay(shownDate, location, calc);
  const imsak = new Date(day.times.fajr.getTime() - imsakMinutes * 60_000);
  const time = (date: Date) => formatTime(date, { timeZone: location.timeZone, clock, language });
  const minuteLabel = (value: number) => (value === 0 ? t.common.off : t.common.minutes(localizeDigits(value, language)));

  const setSuhoor = async (value: number) => {
    useSettings.getState().updateAlerts({ suhoorMinutes: value });
    if (value === 0 || useSettings.getState().notificationsEnabled) return;
    if (await enableNotifications()) return;
    useSettings.getState().updateAlerts({ suhoorMinutes: 0 });
    Alert.alert(t.notifications.enable, t.notifications.denied, [
      { text: t.common.cancel, style: 'cancel' },
      { text: t.location.openSettings, onPress: () => void Linking.openSettings() },
    ]);
  };

  return (
    <Screen>
      {fasting ? (
        <FastingCountdown fasting={fasting} now={now} />
      ) : status.active ? null : (
        <Card style={styles.upcoming}>
          <Txt muted>{t.ramadan.beginsTitle}</Txt>
          <Txt variant="title">{t.ramadan.days(status.daysUntil, localizeDigits(status.daysUntil, language))}</Txt>
          <Txt style={styles.centred}>{t.ramadan.expected(formatGregorian(status.start, language))}</Txt>
        </Card>
      )}

      <Section label={status.active || fasting ? t.ramadan.times : t.ramadan.firstDay} hint={t.ramadan.calendarNote}>
        <Card>
          <Row icon="hourglass-outline" label={t.ramadan.imsak} value={time(imsak)} />
          <Divider />
          <Row icon="cloudy-night-outline" label={t.ramadan.fajr} value={time(day.times.fajr)} />
          <Divider />
          <Row icon="restaurant-outline" label={t.ramadan.iftar} value={time(day.times.maghrib)} />
        </Card>
      </Section>

      <Section label={t.ramadan.imsakBefore} hint={t.ramadan.imsakHint}>
        <Segmented
          value={imsakMinutes}
          onChange={(value) => useSettings.getState().update({ imsakMinutes: value })}
          options={IMSAK_CHOICES.map((value) => ({ value, label: minuteLabel(value) }))}
        />
      </Section>

      <Section label={t.ramadan.suhoorAlert} hint={t.ramadan.suhoorHint}>
        <Segmented
          value={suhoorMinutes}
          onChange={(value) => void setSuhoor(value)}
          options={SUHOOR_CHOICES.map((value) => ({ value, label: minuteLabel(value) }))}
        />
      </Section>

      <Khatma
        active={status.active}
        year={status.year}
        length={status.length}
        day={status.active ? status.day : 1}
        todayKey={dateKey(today)}
      />
    </Screen>
  );
}

function Khatma({
  active,
  year,
  length,
  day,
  todayKey,
}: {
  active: boolean;
  year: number;
  length: number;
  day: number;
  todayKey: string;
}) {
  const theme = useTheme();
  const { t, language } = useLanguage();
  const khatma = useProgress((state) => state.khatma);
  const digits = (value: number) => localizeDigits(value, language);

  const read = khatma.year === year ? khatma.read : 0;
  const readToday = khatma.year === year && khatma.day === todayKey ? khatma.today : 0;
  const plan = khatmaToday({ goal: khatma.goal, read, readToday, daysLeft: length - day + 1 });

  const add = (pages: number) => {
    void Haptics.selectionAsync();
    useProgress.getState().readPages(year, todayKey, pages, plan.total);
  };

  return (
    <Section label={t.ramadan.khatma} hint={t.ramadan.pagesNote}>
      <Segmented
        value={khatma.goal}
        onChange={(goal) => useProgress.getState().setKhatmaGoal(goal)}
        options={[1, 2, 3].map((value) => ({ value, label: t.ramadan.khatmaGoal(value) }))}
      />
      <Card style={styles.plan}>
        {active ? (
          <>
            <Txt variant="heading">
              {plan.finished
                ? t.ramadan.khatmaDone
                : plan.leftToday > 0
                  ? t.ramadan.todayLeft(digits(plan.leftToday))
                  : t.ramadan.todayDone}
            </Txt>
            <View
              style={[styles.track, { backgroundColor: theme.surfaceAlt }]}
              accessibilityRole="progressbar"
              accessibilityValue={{ min: 0, max: plan.total, now: read }}>
              <View style={[styles.fill, { backgroundColor: theme.accent, width: `${(read / plan.total) * 100}%` }]} />
            </View>
            <Txt muted>{t.ramadan.progress(digits(read), digits(plan.total))}</Txt>
            {plan.finished ? null : (
              <View style={styles.buttons}>
                {[1, 5, 20].map((pages) => (
                  <View key={pages} style={styles.flex}>
                    <Button kind="secondary" label={t.ramadan.addPages(digits(pages))} onPress={() => add(pages)} />
                  </View>
                ))}
              </View>
            )}
            {plan.leftToday > 0 && !plan.finished ? (
              <Button icon="checkmark" label={t.ramadan.markToday} onPress={() => add(plan.leftToday)} />
            ) : null}
            {read > 0 ? <Button kind="secondary" icon="arrow-undo-outline" label={t.ramadan.removePage} onPress={() => add(-1)} /> : null}
          </>
        ) : (
          <Txt variant="heading">{t.ramadan.perDay(digits(Math.ceil((QURAN_PAGES * khatma.goal) / length)))}</Txt>
        )}
      </Card>
    </Section>
  );
}

const styles = StyleSheet.create({
  upcoming: { padding: spacing.xl, alignItems: 'center', gap: spacing.xs },
  centred: { textAlign: 'center' },
  plan: { padding: spacing.lg, gap: spacing.md },
  track: { height: 8, borderRadius: 4, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4 },
  buttons: { flexDirection: 'row', gap: spacing.sm },
  flex: { flex: 1 },
});
