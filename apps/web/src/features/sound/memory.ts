// The sound's settings kept on the device (openspec add-sound-player, design.md decision 8): `slp-sound` in
// chrome.storage.local (localStorage on a page): the master volume, muted, the header's player shown. Followed while the
// panel is open: the browser's command (the service worker toggles `muted`) and the panels of other tabs change it too.
import { SOUND_KEY, soundSettings, type SoundSettings } from '@slopesque/shared';

const ext = () => typeof chrome !== 'undefined' && !!chrome.storage?.local;

export async function loadSound(): Promise<SoundSettings> {
  try {
    const raw = ext()
      ? (await chrome.storage.local.get({ [SOUND_KEY]: null }))[SOUND_KEY]
      : JSON.parse(localStorage.getItem(SOUND_KEY) ?? 'null');
    return soundSettings(raw);
  } catch {
    return soundSettings(null);
  }
}

export function saveSound(s: SoundSettings) {
  try {
    if (ext()) void chrome.storage.local.set({ [SOUND_KEY]: s }).catch(() => undefined);
    else localStorage.setItem(SOUND_KEY, JSON.stringify(s));
  } catch {
    /* private mode, quota: kept in memory */
  }
}

/** Calls `take` with the settings each time they change elsewhere; the function returned stops. */
export function followSound(take: (s: SoundSettings) => void): () => void {
  if (ext() && chrome.storage.onChanged) {
    const changed = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === 'local' && changes[SOUND_KEY]) take(soundSettings(changes[SOUND_KEY].newValue));
    };
    chrome.storage.onChanged.addListener(changed);
    return () => chrome.storage.onChanged.removeListener(changed);
  }
  const changed = (e: StorageEvent) => {
    if (e.key === SOUND_KEY) take(soundSettings(JSON.parse(e.newValue ?? 'null')));
  };
  addEventListener('storage', changed);
  return () => removeEventListener('storage', changed);
}
