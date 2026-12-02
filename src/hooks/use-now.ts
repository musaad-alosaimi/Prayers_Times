import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/** The current time, refreshed every `interval` ms and whenever the app returns to the foreground. */
export function useNow(interval = 1000): Date {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      clearTimeout(timer);
      setNow(new Date());
      // Align to the clock so the countdown changes exactly on the second.
      timer = setTimeout(tick, interval - (Date.now() % interval));
    };
    tick();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') tick();
    });
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [interval]);

  return now;
}
