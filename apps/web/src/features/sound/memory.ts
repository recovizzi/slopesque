// The sound's settings kept on the device (openspec add-sound-player, design.md decision 8): `slp-sound` in
// chrome.storage.local (localStorage on a page): the master volume, muted, the header's player shown. Followed while the
// panel is open: the browser's command (the service worker toggles `muted`) and the panels of other tabs change it too.
import { SOUND_KEY, soundSettings, type SoundSettings } from '@slopesque/shared';
import { deviceArea } from '../../lib/ext';

export async function loadSound(): Promise<SoundSettings> {
  try {
    return soundSettings(await deviceArea.get(SOUND_KEY));
  } catch {
    return soundSettings(null);
  }
}

export function saveSound(s: SoundSettings) {
  void deviceArea.set(SOUND_KEY, s).catch(() => undefined); // private mode, quota: kept in memory
}

/** Calls `take` with the settings each time they change elsewhere; the function returned stops. */
export const followSound = (take: (s: SoundSettings) => void): (() => void) =>
  deviceArea.follow(SOUND_KEY, value => take(soundSettings(value)));
