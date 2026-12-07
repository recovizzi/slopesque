// Whether the sound's scripts run in the sites the panel frames: the optional access to every site given, the extension
// registers media-hook.js in them (openspec add-sound-player, design.md decision 1), which then sets their volume
// (page × master) by itself. Read at the start (useSoundSetup), followed while the panel lives. Outside the extension:
// never.
import { ALL_SITES } from '@slopesque/shared';

let given = false,
  started = false;

/** Starts following the access (once); the function returned stops it. */
export function followSitesAccess(): () => void {
  const c = typeof chrome !== 'undefined' && typeof chrome.permissions?.contains === 'function' ? chrome : null;
  if (!c || started) return () => undefined;
  started = true;
  const sync = () =>
    void c.permissions.contains({ origins: ALL_SITES }).then(
      on => (given = on),
      () => undefined,
    );
  sync();
  c.permissions.onAdded?.addListener(sync);
  c.permissions.onRemoved?.addListener(sync);
  return () => {
    started = false;
    c.permissions.onAdded?.removeListener(sync);
    c.permissions.onRemoved?.removeListener(sync);
  };
}

/** The sound's hook runs in a site framed from now on. */
export const soundHookRuns = () => given;
