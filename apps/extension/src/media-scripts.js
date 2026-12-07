// @ts-check
// The sound of the sites framed by the panel (openspec add-sound-player, design.md decisions 1 and 9): its two scripts
// (media-hook.js in the page's world, media-bridge.js in the isolated one) registered at runtime in every frame, at
// document_start, `about:blank` / `srcdoc` / `blob:` frames of a site included — while the optional access to every site
// is given (at the start when it already is, and each time it is), unregistered when it is taken back. Never static
// `content_scripts` on <all_urls>: that would make the access to every site required (a warning at install, the
// extension disabled at an update). Both scripts do nothing outside our panel (location.ancestorOrigins). The browser's
// command « Couper le son » toggles the muting kept on the device (each panel follows it).
import { DEFAULT_SOUND, MUTE_COMMAND, SOUND_KEY, soundSettings, toggleMute } from '@slopesque/shared/media-wire';

import { ALL_SITES as SITES } from '@slopesque/shared/panel-wire';
const HOOK = 'slp-media-hook',
  BRIDGE = 'slp-media-bridge';

/** @param {string} id @param {string} file @param {'MAIN' | 'ISOLATED'} world */
const script = (id, file, world) => ({
  id,
  js: [file],
  world,
  matches: SITES,
  allFrames: true,
  matchOriginAsFallback: true,
  runAt: /** @type {const} */ ('document_start'),
  persistAcrossSessions: true,
});

async function sync() {
  const on = await chrome.permissions.contains({ origins: SITES }).catch(() => false);
  const have = (await chrome.scripting.getRegisteredContentScripts({ ids: [HOOK, BRIDGE] })).map(s => s.id);
  if (!on) {
    if (have.length) await chrome.scripting.unregisterContentScripts({ ids: have });
    return;
  }
  if (have.length === 2) return;
  if (have.length) await chrome.scripting.unregisterContentScripts({ ids: have });
  await chrome.scripting.registerContentScripts([
    script(HOOK, 'media-hook.js', 'MAIN'),
    script(BRIDGE, 'media-bridge.js', 'ISOLATED'),
  ]);
}

let queue = Promise.resolve();
/** One registration at a time (the start, an install and a permission may come together). */
const resync = () => {
  queue = queue.then(sync).catch(() => undefined);
};

async function toggleMuted() {
  const got = await chrome.storage.local.get({ [SOUND_KEY]: DEFAULT_SOUND });
  await chrome.storage.local.set({ [SOUND_KEY]: toggleMute(soundSettings(got[SOUND_KEY])) });
}

/** Registered at the service worker's start. */
export function mediaScripts() {
  chrome.permissions.onAdded.addListener(resync);
  chrome.permissions.onRemoved.addListener(resync);
  chrome.runtime.onInstalled.addListener(resync);
  chrome.commands.onCommand.addListener(command => {
    if (command === MUTE_COMMAND) void toggleMuted().catch(() => undefined);
  });
  resync();
}
