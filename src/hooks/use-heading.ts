import * as Location from 'expo-location';
import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';

export type HeadingState =
  | { status: 'starting' }
  | { status: 'unavailable' }
  | { status: 'ready'; heading: number; isTrueNorth: boolean; accuracy: number };

const NO_SIGNAL_MS = 3500;

/**
 * Device heading from the operating system's fused compass, which already handles
 * calibration, tilt and magnetic declination. Runs only while the screen is focused.
 */
export function useHeading(): HeadingState {
  const [state, setState] = useState<HeadingState>({ status: 'starting' });

  useFocusEffect(
    useCallback(() => {
      let active = true;
      let subscription: Location.LocationSubscription | undefined;
      let timer: ReturnType<typeof setTimeout> | undefined;

      const fail = () => {
        if (active) setState({ status: 'unavailable' });
      };

      (async () => {
        await Location.requestForegroundPermissionsAsync().catch(() => undefined);
        if (!active) return;
        // Counted from here, so time spent on the permission dialog is not mistaken for a dead sensor.
        timer = setTimeout(() => {
          setState((current) => (current.status === 'starting' ? { status: 'unavailable' } : current));
        }, NO_SIGNAL_MS);
        const next = await Location.watchHeadingAsync(({ trueHeading, magHeading, accuracy }) => {
          if (!active) return;
          // trueHeading is -1 when the system cannot correct for declination.
          const isTrueNorth = trueHeading >= 0;
          const heading = isTrueNorth ? trueHeading : magHeading;
          if (heading >= 0) setState({ status: 'ready', heading, isTrueNorth, accuracy });
        }, fail);
        if (active) subscription = next;
        else next.remove();
      })().catch(fail);

      return () => {
        active = false;
        clearTimeout(timer);
        subscription?.remove();
      };
    }, []),
  );

  return state;
}
