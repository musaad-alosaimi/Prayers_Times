import { StyleSheet, View } from 'react-native';

import { Txt } from '@/components/ui';
import { useLanguage } from '@/i18n/language';
import { spacing, useTheme } from '@/theme';

/** The map library is native only. The web preview still lists the mosques below. */
export function MosqueMap() {
  const theme = useTheme();
  const { t } = useLanguage();
  return (
    <View style={[styles.fill, { backgroundColor: theme.surfaceAlt }]}>
      <Txt muted style={styles.text}>
        {t.mosques.mapUnavailable}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: spacing.xl },
  text: { textAlign: 'center' },
});
