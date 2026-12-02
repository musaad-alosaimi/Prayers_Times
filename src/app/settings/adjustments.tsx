import { Fragment } from 'react';

import { Button, Card, Divider, Screen, Section, Stepper, SwitchRow } from '@/components/ui';
import { useLanguage } from '@/i18n/language';
import { civilDateOf } from '@/lib/civil-date';
import { formatHijri, localizeDigits } from '@/lib/format';
import { toHijri } from '@/lib/hijri';
import { DEFAULT_CALC, PRAYER_KEYS, SALAH_KEYS } from '@/lib/prayer-times';
import { useSettings } from '@/store/settings';

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export default function AdjustmentsScreen() {
  const { t, language } = useLanguage();
  const calc = useSettings((state) => state.calc);
  const showIqama = useSettings((state) => state.showIqama);
  const iqama = useSettings((state) => state.iqamaMinutes);
  const hijriOffset = useSettings((state) => state.hijriOffset);
  const location = useSettings((state) => state.location);
  const { update, updateCalc } = useSettings.getState();

  const signed = (value: number) => localizeDigits(value > 0 ? `+${value}` : String(value), language);
  const today = civilDateOf(new Date(), location?.timeZone);

  return (
    <Screen>
      <Section label={t.adjustments.prayerOffsets} hint={t.adjustments.prayerOffsetsHint}>
        <Card>
          {PRAYER_KEYS.map((key, index) => (
            <Fragment key={key}>
              {index > 0 ? <Divider /> : null}
              <Stepper
                label={t.prayers[key]}
                display={signed(calc.adjustments[key])}
                onStep={(step) =>
                  updateCalc({ adjustments: { ...calc.adjustments, [key]: clamp(calc.adjustments[key] + step, -30, 30) } })
                }
              />
            </Fragment>
          ))}
        </Card>
        <Button kind="secondary" label={t.adjustments.resetOffsets} onPress={() => updateCalc({ adjustments: DEFAULT_CALC.adjustments })} />
      </Section>

      <Section label={t.adjustments.iqama}>
        <Card>
          <SwitchRow label={t.adjustments.showIqama} value={showIqama} onChange={(value) => update({ showIqama: value })} />
          {showIqama
            ? SALAH_KEYS.map((key) => (
                <Fragment key={key}>
                  <Divider />
                  <Stepper
                    label={t.prayers[key]}
                    display={localizeDigits(iqama[key], language)}
                    onStep={(step) => update({ iqamaMinutes: { ...iqama, [key]: clamp(iqama[key] + step, 1, 60) } })}
                  />
                </Fragment>
              ))
            : null}
        </Card>
      </Section>

      <Section label={t.adjustments.hijri} hint={formatHijri(toHijri(today, hijriOffset), language)}>
        <Card>
          <Stepper
            label={t.adjustments.hijriOffset}
            display={signed(hijriOffset)}
            onStep={(step) => update({ hijriOffset: clamp(hijriOffset + step, -2, 2) })}
          />
        </Card>
      </Section>
    </Screen>
  );
}
