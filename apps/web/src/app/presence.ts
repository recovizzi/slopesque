// Who is there (openspec panel-persistence, keep-panel-alive): several tabs may have the panel, only the one on screen
// stays connected. A tab hidden — or the panel hidden, kept alive by its sound — lets go after 30 s (the presence, the
// server's sockets); shown again it connects again, if it has a code and no fatal reason stops it.
import { PRESENCE } from '@slopesque/shared';
import { away, onAway } from '../lib/panel-shown';
import { connect, disconnect } from './net';
import { useStore } from './store';

/** Follows the panel's visibility from now on; the function returned stops. */
export function keepConnectedWhileShown(): () => void {
  let timer = 0,
    wasAway = away();
  const stop = onAway(() => {
    if (away() === wasAway) return;
    wasAway = away();
    clearTimeout(timer);
    if (wasAway) {
      timer = window.setTimeout(disconnect, PRESENCE.hiddenTabMs);
      return;
    }
    const { conn, device, fatal } = useStore.getState();
    if (conn === 'idle' && device.code && !fatal) connect();
  });
  return () => {
    clearTimeout(timer);
    stop();
  };
}
