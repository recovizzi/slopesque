// The server's time as of now, outside a render (a command, a key press): this device's clock corrected by the skew
// measured at the connection (store.clockSkew). In a render, `useClockSkew()` and
// `useServerNow()` follow it.
import { useNow } from '../design';
import { useStore } from './store';

export const serverNow = () => Date.now() + useStore.getState().clockSkew;

/** The server's time − this device's (ms), measured at the handshake: for a piece that keeps its own time (a
 *  `<Countdown skew>`, the wheel's needle drawn each frame). */
export const useClockSkew = () => useStore(s => s.clockSkew);

/** The server's time (this device's clock corrected by the skew), refreshed every `every` ms while `on`: the time
 *  left of a round, a poll, a vote is the server's deadline minus this. */
export function useServerNow(every = 1000, on = true) {
  return useNow(every, on) + useClockSkew();
}
