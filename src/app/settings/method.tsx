import { router } from 'expo-router';
import { Fragment } from 'react';

import { Card, Divider, Row, Screen } from '@/components/ui';
import { useLanguage } from '@/i18n/language';
import { METHOD_IDS, methodForCountry, type MethodChoice } from '@/lib/methods';
import { useSettings } from '@/store/settings';

export default function MethodScreen() {
  const { t } = useLanguage();
  const method = useSettings((state) => state.calc.method);
  const countryCode = useSettings((state) => state.location?.countryCode);

  const choose = (value: MethodChoice) => {
    useSettings.getState().updateCalc({ method: value });
    router.back();
  };

  return (
    <Screen>
      <Card>
        <Row
          label={t.settings.automatic}
          value={t.methods[methodForCountry(countryCode)]}
          selected={method === 'auto'}
          onPress={() => choose('auto')}
        />
        {METHOD_IDS.map((id) => (
          <Fragment key={id}>
            <Divider />
            <Row label={t.methods[id]} selected={method === id} onPress={() => choose(id)} />
          </Fragment>
        ))}
      </Card>
    </Screen>
  );
}
