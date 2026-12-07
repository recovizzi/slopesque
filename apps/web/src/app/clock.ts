// The server's time as of now, outside a render (a command, a key press): this device's clock corrected by the skew
// measured at the connection (store.clockSkew). In a render, `useClockSkew()` (hooks.ts) follows it.
import { useStore } from './store';

export const serverNow = () => Date.now() + useStore.getState().clockSkew;
