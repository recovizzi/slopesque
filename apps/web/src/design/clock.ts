// The time for the library's pieces that count (Countdown, Elapsed) and for the features that still read it themselves:
// under all the layers, as cls.ts and hooks.ts. The server's time (this clock corrected by the skew) is app/hooks.ts's
// useServerNow(): design/ never reads the store.
import { useEffect, useState } from 'react';

/** Date.now(), refreshed every `ms` while `on` (a round open, a vote running), and no longer once `until` is past (a
 *  countdown over: the last refresh is the first one at or after `until`). */
export function useNow(ms: number, on = true, until = Infinity) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!on) return;
    const t = setInterval(() => {
      const at = Date.now();
      setNow(at);
      if (at >= until) clearInterval(t);
    }, ms);
    return () => clearInterval(t);
  }, [ms, on, until]);
  return now;
}
