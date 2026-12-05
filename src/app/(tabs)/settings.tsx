import Constants from 'expo-constants';
import { router } from 'expo-router';
import { Alert, View } from 'react-native';

import { Card, Divider, Row, Screen, Section, Segmented, Txt } from '@/components/ui';
import { useLanguage } from '@/i18n/language';
import { resolveMethod } from '@/lib/methods';
import { hasWidget, requestAddWidget } from '@/lib/widget';
import { useSettings } from '@/store/settings';
import { spacing } from '@/theme';

export default function SettingsScreen() {
  const { t, language } = useLanguage();
  const settings = useSettings();
  const { calc, location, update, updateCalc } = settings;
  const methodName = t.methods[resolveMethod(calc.method, location?.countryCode)];

  return (
    <Screen tab title={t.settings.title}>
      <Card>
        <Row
          icon="location-outline"
          label={t.settings.location}
          value={location ? location.name[language] : t.settings.notSet}
          onPress={() => router.push('/location')}
        />
        <Divider />
        <Row
          icon="notifications-outline"
          label={t.settings.notifications}
          onPress={() => router.push('/settings/notifications')}
        />
        {hasWidget ? (
          <>
            <Divider />
            <Row
              icon="apps-outline"
              label={t.widget.add}
              hint={t.widget.addHint}
              onPress={() => {
                if (!requestAddWidget()) Alert.alert(t.widget.add, t.widget.unsupported);
              }}
            />
          </>
        ) : null}
      </Card>

      <Section label={t.settings.calculation}>
        <Card>
          <Row
            icon="calculator-outline"
            label={t.settings.method}
            value={calc.method === 'auto' ? t.settings.automatic : methodName}
            onPress={() => router.push('/settings/method')}
          />
          <Divider />
          <Row icon="options-outline" label={t.settings.adjustments} onPress={() => router.push('/settings/adjustments')} />
        </Card>
      </Section>

      <Section label={t.settings.madhab}>
        <Segmented
          value={calc.madhab}
          onChange={(madhab) => updateCalc({ madhab })}
          options={[
            { value: 'shafi', label: t.settings.shafi },
            { value: 'hanafi', label: t.settings.hanafi },
          ]}
        />
      </Section>

      <Section label={t.settings.highLatitude}>
        <Segmented
          value={calc.highLatitude}
          onChange={(highLatitude) => updateCalc({ highLatitude })}
          options={(['auto', 'middle', 'seventh', 'twilight'] as const).map((value) => ({
            value,
            label: t.settings.highLatitudeOptions[value],
          }))}
        />
      </Section>

      <Section label={t.settings.appearance}>
        <Segmented
          value={settings.theme}
          onChange={(theme) => update({ theme })}
          options={(['system', 'light', 'dark'] as const).map((value) => ({ value, label: t.settings.themeOptions[value] }))}
        />
      </Section>

      <Section label={t.settings.language}>
        <Segmented
          value={settings.language}
          onChange={(value) => update({ language: value })}
          options={[
            { value: 'system', label: t.settings.languageSystem },
            { value: 'ar', label: 'العربية' },
            { value: 'en', label: 'English' },
          ]}
        />
      </Section>

      <Section label={t.settings.clock}>
        <Segmented
          value={settings.clock}
          onChange={(clock) => update({ clock })}
          options={[
            { value: '12', label: t.settings.clock12 },
            { value: '24', label: t.settings.clock24 },
          ]}
        />
      </Section>

      <Section label={t.settings.about}>
        <Card>
          <Row label={t.settings.version} value={Constants.expoConfig?.version ?? ''} />
          <Divider />
          <View style={{ padding: spacing.lg }}>
            <Txt variant="caption" muted>
              {t.settings.credits}
            </Txt>
          </View>
        </Card>
      </Section>
    </Screen>
  );
}
