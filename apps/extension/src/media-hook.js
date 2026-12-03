// @ts-check
// The sound of a site framed by the panel (openspec add-sound-player, design.md decisions 1, 2 and 4), in the PAGE's
// world, registered at runtime in every frame at document_start (media-scripts.js) — before any script of the site.
// It does nothing unless an extension's page is above it (location.ancestorOrigins: this world can't know our id; the
// bridge checks it). It sees the media elements (media-elements.js: play(), `autoplay`, even a `new Audio()` never put
// in the page; the virtual volume) and Web Audio (media-web-audio.js), bundled into this one script by esbuild. It tells
// the frame's state (playing, paused, ended; audible — `null` once nothing is left to play or resume: its media
// dropped, emptied or failed, as a single-page site going to another page does) to the bridge (media-bridge.js) and
// takes its commands (play, pause, the master gain), as JSON text in CustomEvents on `window` — the site may see or
// forge them: at worst a false « playing », or its own media paused. The natives are kept at start: a site redefining
// them later changes nothing.
import { MEDIA_COMMAND_EVENT, MEDIA_STATE_EVENT } from '@slopesque/shared/media-wire';
import { hookElements } from './media-elements.js';
import { hookWebAudio } from './media-web-audio.js';

/** Some extension's page is above this frame. */
function belowExtension() {
  const above = location.ancestorOrigins;
  if (!above) return false; // Firefox before 148: no gate, nothing runs
  for (let i = 0; i < above.length; i++) if (/^(chrome|moz)-extension:/.test(above.item(i) ?? '')) return true;
  return false;
}

if (belowExtension()) hook();

function hook() {
  const listen = EventTarget.prototype.addEventListener,
    dispatch = EventTarget.prototype.dispatchEvent;
  const Custom = CustomEvent,
    stringify = JSON.stringify,
    parse = JSON.parse,
    later = setTimeout.bind(window);
  const elements = hookElements(changed);
  if (!elements) return;
  const audio = hookWebAudio(changed);
  const parts = [elements, audio];

  /** The frame's state: null when nothing is there to play or resume (nothing played yet, or all of it dropped,
   *  emptied or failed: a single-page site gone to another page). */
  function frameState() {
    const [e, a] = parts.map(p => p.state());
    if (!e.any && !a.any) return null;
    const playing = e.playing || a.playing;
    return { state: playing ? 'playing' : e.paused || a.paused ? 'paused' : 'ended', audible: e.audible || a.audible };
  }

  let last = '',
    pending = false;
  /** The frame's state may have changed: told 50 ms later (once for a burst). */
  function changed() {
    if (pending) return;
    pending = true;
    later(report, 50);
  }
  function report() {
    pending = false;
    const s = frameState();
    // nothing left after a state: `null`, once (the panel lets the source go)
    const text = s ? stringify(s) : last ? 'null' : '';
    if (text === last) return;
    last = text;
    dispatch.call(window, new Custom(MEDIA_STATE_EVENT, { detail: text }));
  }

  listen.call(window, MEDIA_COMMAND_EVENT, e => {
    const detail = e instanceof Custom ? e.detail : null;
    if (typeof detail !== 'string' || detail.length > 100) return;
    let c;
    try {
      c = parse(detail);
    } catch {
      return;
    }
    if (c?.type === 'gain' && typeof c.gain === 'number' && c.gain >= 0 && c.gain <= 1)
      for (const p of parts) p.setGain(c.gain);
    else if (c?.type === 'command' && (c.command === 'pause' || c.command === 'play')) {
      // pause: what plays, kept; play: what the pause stopped (else the media started last), the contexts it suspended
      for (const p of parts) (c.command === 'pause' ? p.pause : p.resume)();
      changed();
    }
  });
}
