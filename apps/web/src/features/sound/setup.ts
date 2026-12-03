// The sound started with the panel (openspec add-sound-player): the settings read from the device and followed, the
// sites' frames heard (bridge.ts). Once, in App.
import { useEffect } from 'react';
import { startSoundBridge } from './bridge';
import { followSound, loadSound } from './memory';
import { useSound } from './store';

export function useSoundSetup() {
  useEffect(() => {
    let live = true;
    void loadSound().then(s => live && useSound.getState().loadSettings(s));
    const unfollow = followSound(s => useSound.getState().loadSettings(s));
    const stop = startSoundBridge();
    return () => {
      live = false;
      unfollow();
      stop();
    };
  }, []);
}
