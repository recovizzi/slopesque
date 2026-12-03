// @ts-check
// The bridge between a site framed by the panel and the panel (openspec add-sound-player, design.md decision 3), in the
// extension's ISOLATED world, registered at runtime in every frame at document_start (media-scripts.js). It does
// nothing unless OUR extension's page is above it (location.ancestorOrigins holds our origin). It takes the frame's
// state from the page's world (media-hook.js), adds what plays (the Media Session's title, else the page's) and the
// site, and sends it to the panel of its tab over a runtime.connect port (opened at the first sound; at once in a
// direct frame named `slp:<owner>`, its hello, so that a nested frame can be linked to it); it passes the panel's
// commands on to the page's world, checked against the closed list of media-wire.ts (no zod here: this script is
// parsed in every frame of every site). The master gain is read from the device at once (the first sound already at
// the right volume), then pushed by the panel. Nothing left to play or resume in the frame: `media: null` (the panel
// lets its source go); its document leaving (pagehide): the port closed at once.
import {
  FRAME_NAME_PREFIX,
  MEDIA_COMMAND_EVENT,
  MEDIA_COMMANDS,
  MEDIA_LIMITS,
  MEDIA_PORT,
  MEDIA_STATE_EVENT,
  MEDIA_STATES,
  SOUND_KEY,
  masterGain,
  soundSettings,
} from '@slopesque/shared/media-wire';

/** Where this frame is below our panel: null when it isn't. */
function place() {
  const above = location.ancestorOrigins;
  if (!above || typeof chrome === 'undefined' || !chrome.runtime?.id) return null;
  const own = new URL(chrome.runtime.getURL('')).origin;
  for (let depth = 0; depth < above.length; depth++)
    if (above.item(depth) === own)
      return { depth, origin: depth === 0 ? location.origin : (above.item(depth - 1) ?? '') };
  return null;
}

const at = place();
if (at) bridge(at.depth, at.origin);

/** @param {number} depth @param {string} origin */
function bridge(depth, origin) {
  const L = MEDIA_LIMITS;
  const name = depth === 0 && window.name.startsWith(FRAME_NAME_PREFIX) ? window.name.slice(0, L.name) : null;
  const link = { name, depth: Math.min(depth, L.depth), origin: origin.slice(0, L.origin) };
  const site = location.hostname.slice(0, L.site);
  const title = () =>
    (navigator.mediaSession?.metadata?.title || document.title || '').replace(/\s+/g, ' ').trim().slice(0, L.title);
  /** @type {chrome.runtime.Port | null} */
  let port = null;
  /** @type {{ state: string, audible: boolean } | null} */
  let media = null;
  let sent = '';

  /** @param {unknown} c */
  const toPage = c => window.dispatchEvent(new CustomEvent(MEDIA_COMMAND_EVENT, { detail: JSON.stringify(c) }));
  /** The panel's message: a command of the closed list, or a gain from 0 to 1. @param {unknown} m */
  function command(m) {
    const c = /** @type {{ type?: unknown, command?: unknown, gain?: unknown } | null} */ (m);
    if (c?.type === 'command' && MEDIA_COMMANDS.some(k => k === c.command))
      toPage({ type: 'command', command: c.command });
    else if (c?.type === 'gain' && typeof c.gain === 'number' && c.gain >= 0 && c.gain <= 1)
      toPage({ type: 'gain', gain: c.gain });
  }
  function send() {
    if (!port && !media && !name) return; // nothing to say: no port opened for it
    if (!port)
      try {
        const p = chrome.runtime.connect({ name: MEDIA_PORT });
        p.onMessage.addListener(command);
        p.onDisconnect.addListener(() => {
          port = null;
          sent = '';
        });
        port = p;
      } catch {
        return; // the extension reloaded: this script is an orphan
      }
    const message = { link, title: title(), site, media };
    const text = JSON.stringify(message);
    if (text === sent) return;
    sent = text;
    try {
      port.postMessage(message);
    } catch {
      port = null;
    }
  }

  addEventListener(MEDIA_STATE_EVENT, e => {
    const detail = e instanceof CustomEvent ? e.detail : null;
    if (typeof detail !== 'string' || detail.length > 100) return;
    try {
      const s = JSON.parse(detail);
      if (s === null)
        media = null; // nothing left to play or resume: the panel lets the source go
      else if (!MEDIA_STATES.some(k => k === s?.state) || typeof s.audible !== 'boolean') return;
      else media = { state: s.state, audible: s.audible };
    } catch {
      return;
    }
    send();
  });
  if (name) send(); // the panel's own frame: known before it plays
  // the document leaves (another page, or kept in the back/forward cache): its port closed at once, so the panel
  // lets its source go; back from the cache, said again on a new port
  addEventListener('pagehide', () => {
    port?.disconnect();
    port = null;
    sent = '';
  });
  addEventListener('pageshow', e => {
    if (e.persisted) send();
  });
  setInterval(() => {
    if (port && media) send(); // the title may change while it plays (a playlist)
  }, 2000);
  chrome.storage?.local
    .get(SOUND_KEY)
    .then(got => toPage({ type: 'gain', gain: masterGain(soundSettings(got[SOUND_KEY])) }))
    .catch(() => undefined);
}
