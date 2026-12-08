// @ts-check
// The registry of a framed site's media elements (media-elements.js hooks the prototypes onto it): which media may
// play or be resumed, the frame's state they make, the player's pause and resume, the virtual volume. No prototype
// here: the natives it acts through are given, so that it runs on plain objects in the tests.
// A media never put in the page stays known while the site pauses it (the player can resume it); it is forgotten once
// emptied, ended (no loop), or past the few kept paused (the oldest first: a site may drop them without emptying them).
// A media removed from the page is forgotten; an emptied or failed one stops counting until it plays again. The volume
// is virtual: the site reads back its own value, the sound plays at page × master.

/** Paused media never put in the page kept (resumable) at most. */
export const KEPT_OFF_PAGE = 4;

/**
 * What the registry reads of a media element.
 * @typedef {{ paused: boolean, ended: boolean, muted: boolean, isConnected: boolean, autoplay: boolean,
 *   src: string }} Media
 * @typedef {{ any: boolean, playing: boolean, paused: boolean, audible: boolean }} MediaState
 */

/**
 * @template {Media} M
 * @param {{
 *   changed: () => void,
 *   clock: () => number,
 *   listen: (el: M, type: string, fn: (this: M, e: Event) => void) => void,
 *   getVolume: (el: M) => number,
 *   setVolume: (el: M, v: number) => void,
 *   play: (el: M) => Promise<void>,
 *   pause: (el: M) => void,
 * }} natives `changed` is called when the frame's state may have changed; the others are the browser's own
 */
export function mediaRegistry({ changed, clock, listen, getVolume, setVolume, play, pause: nativePause }) {
  let gain = 1;
  /** @type {Set<M>} what may play or be resumed */
  const elements = new Set();
  /** @type {WeakSet<M>} its events listened to (once) */
  const known = new WeakSet();
  /** @type {WeakSet<M>} seen in a document: out of it later, the site dropped it */
  const placed = new WeakSet();
  /** @type {WeakMap<M, number>} the volume the site set (or found) */
  const pageVolume = new WeakMap();
  /** @type {WeakMap<M, number>} when it last started */
  const started = new WeakMap();
  /** @type {WeakSet<M>} emptied or failed since it last started (a page changed by a single-page site, its media
   *  unloaded): nothing to resume, no source until it plays again */
  const idle = new WeakSet();
  /** @type {Set<M>} what the player's pause stopped (resumed by its play) */
  let held = new Set();

  const apply = (/** @type {M} */ el) => setVolume(el, (pageVolume.get(el) ?? 1) * gain);
  /** Its resource unloaded (`emptied` while paused, unless a new one is about to start by itself: not one it already
   *  plays) or failed.
   *  @this {M} @param {Event} e */
  function unloaded(e) {
    if (e.type === 'error' || (this.paused && !(this.autoplay && this.src))) {
      idle.add(this);
      held.delete(this);
    }
    changed();
  }
  /** Its own `play` (that of a media out of the page never reaches the document). @this {M} */
  function played() {
    start(this);
    changed();
  }
  /** Its virtual volume and its events, once. @param {M} el */
  function adopt(el) {
    if (known.has(el)) return;
    known.add(el);
    if (!pageVolume.has(el)) pageVolume.set(el, getVolume(el) ?? 1); // forgotten once: its own value kept
    apply(el);
    listen(el, 'play', played);
    for (const type of ['playing', 'pause', 'ended', 'volumechange']) listen(el, type, changed);
    for (const type of ['emptied', 'error']) listen(el, type, unloaded);
  }
  /** @param {M} el */
  function track(el) {
    adopt(el);
    if (el.isConnected) placed.add(el);
    if (elements.has(el)) return;
    elements.add(el);
    apply(el);
  }
  /** It starts: counted again. @param {M} el */
  function start(el) {
    track(el);
    started.set(el, clock());
    idle.delete(el);
  }
  /** The site calls its play(): it starts, and is no longer the player's to resume. @param {M} el */
  function sitePlay(el) {
    start(el);
    held.delete(el);
  }

  /** The volume the site reads back: undefined when the media is not known (the browser's own value then).
   *  @param {M} el */
  const readVolume = el => (pageVolume.has(el) ? (pageVolume.get(el) ?? 1) : undefined);
  /** The site sets its volume: kept and played at page × master; false when not known or out of range (the browser's
   *  own setter then, its own error). @param {M} el @param {number} n */
  function writeVolume(el, n) {
    if (!pageVolume.has(el) || !(n >= 0 && n <= 1)) return false;
    pageVolume.set(el, n);
    setVolume(el, n * gain);
    return true;
  }

  /** Forgets what can't play nor be resumed any more: dropped from the page, or out of it and ended, emptied, or past
   *  the few kept paused. */
  function prune() {
    const offPage = [];
    for (const el of elements) {
      if (el.isConnected) placed.add(el);
      else if ((el.paused || el.ended) && !held.has(el)) {
        if (placed.has(el) || el.ended || idle.has(el))
          elements.delete(el); // its volume stays virtual
        else offPage.push(el);
      }
    }
    offPage.sort((x, y) => (started.get(x) ?? 0) - (started.get(y) ?? 0));
    for (const el of offPage.slice(0, -KEPT_OFF_PAGE)) elements.delete(el);
  }
  /** What the media say: anything to play or resume, playing, paused, audible.
   *  @returns {MediaState} */
  function state() {
    prune();
    let any = false,
      playing = false,
      paused = false,
      audible = false;
    for (const el of elements) {
      if (idle.has(el)) continue; // unloaded: nothing to resume
      any = true;
      if (!el.paused && !el.ended) {
        playing = true;
        if (!el.muted && (pageVolume.get(el) ?? 1) > 0) audible = true;
      } else if (!el.ended) paused = true;
    }
    return { any, playing, paused, audible };
  }

  /** The player's pause: those playing, kept to be resumed. */
  function pause() {
    const stopped = new Set();
    for (const el of elements)
      if (!el.paused && !el.ended) {
        nativePause(el);
        stopped.add(el);
      }
    if (stopped.size) held = stopped;
  }
  /** What the pause stopped; else the media started last. */
  function resume() {
    let again = [...held].filter(el => el.paused && !el.ended && !idle.has(el));
    if (!again.length) {
      let latest = null,
        at = -1;
      for (const el of elements)
        if (el.paused && !idle.has(el) && (started.get(el) ?? 0) > at) {
          latest = el;
          at = started.get(el) ?? 0;
        }
      again = latest ? [latest] : [];
    }
    held = new Set();
    for (const el of again) {
      started.set(el, clock());
      void play(el).catch(changed);
    }
  }
  /** @param {number} g */
  function setGain(g) {
    gain = g;
    for (const el of elements) apply(el);
  }
  return { adopt, start, sitePlay, readVolume, writeVolume, state, pause, resume, setGain };
}

/** The frame's state from its parts' (the media elements, Web Audio): null when nothing is there to play or resume
 *  (nothing played yet, or all of it dropped, emptied or failed: a single-page site gone to another page).
 *  @param {MediaState[]} parts @returns {{ state: 'playing' | 'paused' | 'ended', audible: boolean } | null} */
export function frameState(parts) {
  let any = false,
    playing = false,
    paused = false,
    audible = false;
  for (const p of parts) {
    any ||= p.any;
    playing ||= p.playing;
    paused ||= p.paused;
    audible ||= p.audible;
  }
  if (!any) return null;
  return { state: playing ? 'playing' : paused ? 'paused' : 'ended', audible };
}
