// @ts-check
// Web Audio in a site framed by the panel, for media-hook.js (openspec add-sound-player, design.md decisions 1 and 4),
// in the PAGE's world: a node connected to a live context's destination goes through an analyser (is a sound really
// coming out? the level before the volume) then a gain (the master volume). The player's pause suspends the contexts
// that run (a game may resume its own); its play resumes those. The natives are kept at start.

/** Hooks Web Audio; `changed` is called when the frame's state may have changed.
 *  @param {() => void} changed */
export function hookWebAudio(changed) {
  const nativeConnect = AudioNode.prototype.connect,
    nativeDisconnect = AudioNode.prototype.disconnect;
  const listen = EventTarget.prototype.addEventListener,
    every = setInterval.bind(window),
    clock = performance.now.bind(performance);

  let gain = 1;
  /** @typedef {{ input: AnalyserNode, gain: GainNode, heard: number, held: boolean }} Route */
  /** @type {Map<AudioContext, Route>} */
  const contexts = new Map();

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

  /** What the contexts say: a sound heard in the last second (playing, audible), or held by the player's pause. */
  function state() {
    let any = false,
      playing = false,
      paused = false;
    const now = clock();
    for (const [ctx, r] of contexts) {
      if (ctx.state === 'running' && now - r.heard < 1000) any = playing = true;
      else if (r.held && ctx.state === 'suspended') any = paused = true;
    }
    return { any, playing, paused, audible: playing };
  }
  function pause() {
    for (const [ctx, r] of contexts)
      if (ctx.state === 'running') {
        r.held = true;
        void ctx.suspend().catch(() => undefined);
      }
  }
  function resume() {
    for (const [ctx, r] of contexts)
      if (r.held) {
        r.held = false;
        void ctx.resume().catch(() => undefined);
      }
  }
  /** @param {number} g */
  function setGain(g) {
    gain = g;
    for (const r of contexts.values()) r.gain.gain.value = g;
  }
  return { state, pause, resume, setGain };
}
