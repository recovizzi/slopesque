// The sound started with the panel (openspec add-sound-player): the settings read from the device and followed, the
// sites' frames heard (bridge.ts), and what the player holds told to the extension's panel (keep-alive.ts). Once, in
// App.
import { useEffect } from 'react';
import { sitesAccess } from '../../lib/site-access';
import { startSoundBridge } from './bridge';
import { reportToPanel } from './keep-alive';
import { followSound, loadSound } from './memory';
import { useSound } from './store';

export function useSoundSetup() {
  useEffect(() => {
    let live = true;
    void loadSound().then(s => live && useSound.getState().loadSettings(s));
    const unfollow = followSound(s => useSound.getState().loadSettings(s));
    const stop = startSoundBridge();
    const unaccess = sitesAccess.subscribe(() => undefined); // the hook in the sites: the chat's player leaves the volume to it
    // in the extension's panel (a frame): what keeps it alive when closed (keep-panel-alive)
    const unreport = parent !== window ? reportToPanel(m => parent.postMessage(m, '*')) : () => undefined;
    return () => {
      live = false;
      unfollow();
      stop();
      unaccess();
      unreport();
    };
  }, []);
}
