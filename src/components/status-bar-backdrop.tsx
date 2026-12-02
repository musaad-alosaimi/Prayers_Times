import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/** A solid strip behind the status bar, so scrolled content never runs into the clock and battery. */
export function StatusBarBackdrop({ color }: { color: string }) {
  const { top } = useSafeAreaInsets();
  return <View pointerEvents="none" style={{ position: 'absolute', top: 0, start: 0, end: 0, height: top, backgroundColor: color }} />;
}
