// @ts-check
// The sound of a site framed by the panel (openspec add-sound-player, design.md decisions 1, 2 and 4), in the PAGE's
// world, registered at runtime in every frame at document_start (media-scripts.js) — before any script of the site.
// It does nothing unless an extension's page is above it (location.ancestorOrigins: this world can't know our id; the
// bridge checks it). It sees every media that plays (HTMLMediaElement.prototype.play: even a `new Audio()` never put in
// the page, or one in a closed shadow root; `play` in capture on the document: `autoplay`), and Web Audio (a node
// connected to a context's destination goes through an analyser — is a sound really coming out? — then a gain: the
// master volume). The volume is virtual: the site reads back its own value, the sound plays at page × master. It tells
// the frame's state (playing, paused, ended; audible — `null` once nothing is left to play or resume: its media
// dropped, emptied or failed, as a single-page site going to another page does) to the bridge (media-bridge.js) and
// takes its commands (play, pause, the master gain), as JSON text in CustomEvents on `window` — the site may see or
// forge them: at worst a false « playing », or its own media paused. The natives are kept at start: a site redefining
// them later changes nothing.
import { MEDIA_COMMAND_EVENT, MEDIA_STATE_EVENT } from '@slopesque/shared/media-wire';

/** Some extension's page is above this frame. */
function belowExtension() {
  const above = location.ancestorOrigins;
  if (!above) return false; // Firefox before 148: no gate, nothing runs
  for (let i = 0; i < above.length; i++) if (/^(chrome|moz)-extension:/.test(above.item(i) ?? '')) return true;
  return false;
}

if (belowExtension()) hook();

function hook() {
  const media = HTMLMediaElement.prototype;
  const nativePlay = media.play,
    nativePause = media.pause;
  const volume = Object.getOwnPropertyDescriptor(media, 'volume');
  const getVolume = volume?.get,
    setVolume = volume?.set;
  const nativeConnect = AudioNode.prototype.connect,
    nativeDisconnect = AudioNode.prototype.disconnect;
  const listen = EventTarget.prototype.addEventListener,
    dispatch = EventTarget.prototype.dispatchEvent;
  const Custom = CustomEvent,
    stringify = JSON.stringify,
    parse = JSON.parse,
    later = setTimeout.bind(window),
    every = setInterval.bind(window),
    clock = performance.now.bind(performance);
  if (!getVolume || !setVolume) return;

  let gain = 1;
  /** @type {Set<HTMLMediaElement>} */
  const elements = new Set();
  /** @type {WeakMap<HTMLMediaElement, number>} the volume the site set (or found) */
  const pageVolume = new WeakMap();
  /** @type {WeakMap<HTMLMediaElement, number>} when it last started */
  const started = new WeakMap();
  /** @type {WeakSet<HTMLMediaElement>} emptied or failed since it last started (a page changed by a single-page site,
   *  its media unloaded): nothing to resume, no source until it plays again */
  const idle = new WeakSet();
  /** @type {Set<HTMLMediaElement>} what the player's pause stopped (resumed by its play) */
  let held = new Set();
  /** @typedef {{ input: AnalyserNode, gain: GainNode, heard: number, held: boolean }} Route */
  /** @type {Map<AudioContext, Route>} */
  const contexts = new Map();

  const apply = (/** @type {HTMLMediaElement} */ el) => setVolume.call(el, (pageVolume.get(el) ?? 1) * gain);
  const EVENTS = ['play', 'playing', 'pause', 'ended', 'volumechange'];
  /** Its resource unloaded (`emptied` while paused: not a new one it already plays) or failed.
   *  @this {HTMLMediaElement} @param {Event} e */
  function unloaded(e) {
    if (e.type === 'error' || this.paused) {
      idle.add(this);
      held.delete(this);
    }
    changed();
  }
  /** @param {HTMLMediaElement} el */
  function track(el) {
    if (elements.has(el)) return;
    elements.add(el);
    if (!pageVolume.has(el)) pageVolume.set(el, getVolume?.call(el) ?? 1); // forgotten once: its own value kept
    apply(el);
    for (const type of EVENTS) listen.call(el, type, changed);
    for (const type of ['emptied', 'error']) listen.call(el, type, unloaded);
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
  Object.defineProperty(media, 'play', {
    configurable: true,
    writable: true,
    /** @this {HTMLMediaElement} @param {unknown[]} args */
    value: function play(...args) {
      start(this);
      held.delete(this);
      return Reflect.apply(nativePlay, this, args);
    },
  });
  // a media started by `autoplay` (no play() call): its `play` event, in capture (it doesn't bubble)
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

  /** A context's route to its speakers: page nodes → analyser (the level, before the volume) → gain → destination.
   *  @param {AudioContext} ctx */
  function route(ctx) {
    let r = contexts.get(ctx);
    if (r) return r;
    const input = ctx.createAnalyser(),
      g = ctx.createGain();
    input.fftSize = 512;
    g.gain.value = gain;
    Reflect.apply(nativeConnect, input, [g]);
    Reflect.apply(nativeConnect, g, [ctx.destination]);
    r = { input, gain: g, heard: 0, held: false };
    contexts.set(ctx, r);
    listen.call(ctx, 'statechange', changed);
    if (contexts.size === 1) every(listenLevels, 250);
    return r;
  }
  /** A destination of a live context (not an offline one) stands for its route.
   *  @param {unknown[]} args */
  const routed = args => {
    const [target] = args;
    if (target instanceof AudioDestinationNode && target.context instanceof AudioContext)
      args[0] = route(target.context).input;
    return args;
  };
  Object.defineProperty(AudioNode.prototype, 'connect', {
    configurable: true,
    writable: true,
    /** @this {AudioNode} @param {unknown[]} args */
    value: function connect(...args) {
      return Reflect.apply(nativeConnect, this, routed(args));
    },
  });
  Object.defineProperty(AudioNode.prototype, 'disconnect', {
    configurable: true,
    writable: true,
    /** @this {AudioNode} @param {unknown[]} args */
    value: function disconnect(...args) {
      return Reflect.apply(nativeDisconnect, this, routed(args));
    },
  });
  const buffer = new Float32Array(512);
  function listenLevels() {
    for (const [ctx, r] of contexts) {
      if (ctx.state !== 'running') continue;
      r.input.getFloatTimeDomainData(buffer);
      let sum = 0;
      for (const x of buffer) sum += x * x;
      if (Math.sqrt(sum / buffer.length) > 0.0005) r.heard = clock();
    }
    changed();
  }

  /** The frame's state: null when nothing is there to play or resume (nothing played yet, or all of it dropped,
   *  emptied or failed: a single-page site gone to another page). */
  function frameState() {
    let playing = false,
      audible = false,
      paused = false,
      any = false;
    for (const el of elements) {
      if (!el.isConnected && (el.paused || el.ended) && !held.has(el)) {
        elements.delete(el); // dropped by the site: forgotten (its volume stays virtual)
        continue;
      }
      if (idle.has(el)) continue; // unloaded: nothing to resume
      any = true;
      if (!el.paused && !el.ended) {
        playing = true;
        if (!el.muted && (pageVolume.get(el) ?? 1) > 0) audible = true;
      } else if (!el.ended) paused = true;
    }
    const now = clock();
    for (const [ctx, r] of contexts) {
      if (ctx.state === 'running' && now - r.heard < 1000) any = playing = audible = true;
      else if (r.held && ctx.state === 'suspended') any = paused = true;
    }
    if (!any) return null;
    return { state: playing ? 'playing' : paused ? 'paused' : 'ended', audible };
  }

  let last = '',
    pending = false;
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

  function pauseAll() {
    const stopped = new Set();
    for (const el of elements)
      if (!el.paused && !el.ended) {
        nativePause.call(el);
        stopped.add(el);
      }
    for (const [ctx, r] of contexts)
      if (ctx.state === 'running') {
        r.held = true;
        void ctx.suspend().catch(() => undefined);
      }
    if (stopped.size) held = stopped;
    changed();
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
    for (const [ctx, r] of contexts)
      if (r.held) {
        r.held = false;
        void ctx.resume().catch(() => undefined);
      }
    changed();
  }
  /** @param {number} g */
  function setGain(g) {
    gain = g;
    for (const el of elements) apply(el);
    for (const r of contexts.values()) r.gain.gain.value = g;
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
    if (c?.type === 'gain' && typeof c.gain === 'number' && c.gain >= 0 && c.gain <= 1) setGain(c.gain);
    else if (c?.type === 'command' && c.command === 'pause') pauseAll();
    else if (c?.type === 'command' && c.command === 'play') resume();
  });
}
