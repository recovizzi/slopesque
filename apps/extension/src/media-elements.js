// @ts-check
// The media elements of a site framed by the panel, for media-hook.js (openspec add-sound-player, design.md decisions
// 1 and 4), in the PAGE's world. A media is seen when it plays: HTMLMediaElement.prototype.play (even a `new Audio()`
// never put in the page, or one in a closed shadow root); `play` in capture on the document (an `autoplay` media of the
// page); and its own `play` once the site gives it `autoplay` (the property, setAttribute, toggleAttribute — replaced on
// HTMLMediaElement.prototype only: no other element pays for it) — a `new Audio()` never put in the page, `autoplay`
// then `src`, no play() (Deezer's player, SON-005): its events never reach the document. A media never put in the page
// stays known while the site pauses it (the player can resume it); it is forgotten once emptied, ended (no loop), or
// past the few kept paused (the oldest first: a site may drop them without emptying them). A media removed from the page
// is forgotten (SON-004); an emptied or failed one stops counting until it plays again. The volume is virtual: the site
// reads back its own value, the sound plays at page × master. The natives are kept at start.

/** Paused media never put in the page kept (resumable) at most. */
const KEPT_OFF_PAGE = 4;

/** @param {unknown} name */
const isAutoplay = name => typeof name === 'string' && name.toLowerCase() === 'autoplay';

/** Hooks the media elements; `changed` is called when the frame's state may have changed. Null when this browser has no
 *  volume accessor to hook (nothing replaced then).
 *  @param {() => void} changed */
export function hookElements(changed) {
  const media = HTMLMediaElement.prototype;
  const nativePlay = media.play,
    nativePause = media.pause,
    nativeSetAttribute = Element.prototype.setAttribute,
    nativeToggleAttribute = Element.prototype.toggleAttribute;
  const volume = Object.getOwnPropertyDescriptor(media, 'volume'),
    autoplay = Object.getOwnPropertyDescriptor(media, 'autoplay');
  const getVolume = volume?.get,
    setVolume = volume?.set;
  const listen = EventTarget.prototype.addEventListener,
    clock = performance.now.bind(performance);
  if (!getVolume || !setVolume) return null;

  let gain = 1;
  /** @type {Set<HTMLMediaElement>} what may play or be resumed */
  const elements = new Set();
  /** @type {WeakSet<HTMLMediaElement>} its events listened to (once) */
  const known = new WeakSet();
  /** @type {WeakSet<HTMLMediaElement>} seen in a document: out of it later, the site dropped it */
  const placed = new WeakSet();
  /** @type {WeakMap<HTMLMediaElement, number>} the volume the site set (or found) */
  const pageVolume = new WeakMap();
  /** @type {WeakMap<HTMLMediaElement, number>} when it last started */
  const started = new WeakMap();
  /** @type {WeakSet<HTMLMediaElement>} emptied or failed since it last started (a page changed by a single-page site,
   *  its media unloaded): nothing to resume, no source until it plays again */
  const idle = new WeakSet();
  /** @type {Set<HTMLMediaElement>} what the player's pause stopped (resumed by its play) */
  let held = new Set();

  const apply = (/** @type {HTMLMediaElement} */ el) => setVolume.call(el, (pageVolume.get(el) ?? 1) * gain);
  /** Its resource unloaded (`emptied` while paused, unless a new one is about to start by itself: not one it already
   *  plays) or failed.
   *  @this {HTMLMediaElement} @param {Event} e */
  function unloaded(e) {
    if (e.type === 'error' || (this.paused && !(this.autoplay && this.src))) {
      idle.add(this);
      held.delete(this);
    }
    changed();
  }
  /** Its own `play` (that of a media out of the page never reaches the document). @this {HTMLMediaElement} */
  function played() {
    start(this);
    changed();
  }
  /** Its virtual volume and its events, once. @param {HTMLMediaElement} el */
  function adopt(el) {
    if (known.has(el)) return;
    known.add(el);
    if (!pageVolume.has(el)) pageVolume.set(el, getVolume?.call(el) ?? 1); // forgotten once: its own value kept
    apply(el);
    listen.call(el, 'play', played);
    for (const type of ['playing', 'pause', 'ended', 'volumechange']) listen.call(el, type, changed);
    for (const type of ['emptied', 'error']) listen.call(el, type, unloaded);
  }
  /** @param {HTMLMediaElement} el */
  function track(el) {
    adopt(el);
    if (el.isConnected) placed.add(el);
    if (elements.has(el)) return;
    elements.add(el);
    apply(el);
  }
  /** It starts: counted again. @param {HTMLMediaElement} el */
  function start(el) {
    track(el);
    started.set(el, clock());
    idle.delete(el);
  }

  Object.defineProperty(media, 'volume', {
    configurable: true,
    enumerable: volume?.enumerable ?? true,
    /** @this {HTMLMediaElement} */
    get() {
      return pageVolume.has(this) ? (pageVolume.get(this) ?? 1) : getVolume.call(this);
    },
    /** @this {HTMLMediaElement} @param {number} v */
    set(v) {
      const n = Number(v);
      if (!pageVolume.has(this) || !(n >= 0 && n <= 1))
        setVolume.call(this, v); // the browser's own error
      else {
        pageVolume.set(this, n);
        setVolume.call(this, n * gain);
      }
    },
  });
  /** @param {string} name @param {(this: HTMLMediaElement, ...args: unknown[]) => unknown} value */
  const method = (name, value) => Object.defineProperty(media, name, { configurable: true, writable: true, value });
  method('play', function play(...args) {
    start(this);
    held.delete(this);
    return Reflect.apply(nativePlay, this, args);
  });
  // a media that may start by itself: its own `play` listened to from now (it may never be in the document)
  method('setAttribute', function setAttribute(...args) {
    if (isAutoplay(args[0])) adopt(this);
    return Reflect.apply(nativeSetAttribute, this, args);
  });
  method('toggleAttribute', function toggleAttribute(...args) {
    if (isAutoplay(args[0])) adopt(this);
    return Reflect.apply(nativeToggleAttribute, this, args);
  });
  const getAutoplay = autoplay?.get,
    setAutoplay = autoplay?.set;
  if (getAutoplay && setAutoplay)
    Object.defineProperty(media, 'autoplay', {
      configurable: true,
      enumerable: autoplay?.enumerable ?? true,
      /** @this {HTMLMediaElement} */
      get() {
        return getAutoplay.call(this);
      },
      /** @this {HTMLMediaElement} @param {boolean} v */
      set(v) {
        if (v) adopt(this);
        setAutoplay.call(this, v);
      },
    });
  // a media of the page started by `autoplay` (no play() call): its `play` event, in capture (it doesn't bubble)
  listen.call(
    document,
    'play',
    e => {
      if (!(e.target instanceof HTMLMediaElement)) return;
      start(e.target);
      changed();
    },
    true,
  );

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
  /** What the media say: anything to play or resume, playing, paused, audible. */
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
        nativePause.call(el);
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
      void Reflect.apply(nativePlay, el, []).catch(changed);
    }
  }
  /** @param {number} g */
  function setGain(g) {
    gain = g;
    for (const el of elements) apply(el);
  }
  return { state, pause, resume, setGain };
}
