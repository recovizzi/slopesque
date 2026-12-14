// The mixer of Web Audio: the context and the output node it is given (in Slopesque's panel, its one context and
// master gain, so the master volume and « Couper le son » apply; in a downloaded or published book, its own context
// and `destination`). A bus is a GainNode; a voice an AudioBufferSourceNode (a loop without a gap) through its own
// gain; the fades are linear ramps, followed by the same course as the virtual mixer's so `value()` is exact.
import { constant, rampTo, valueAt, type Automation } from './automation.js';
import type { Bus, Clip, Gain, Mixer, Voice } from './types.js';

class WebGain implements Gain {
  private course: Automation;
  constructor(
    private readonly param: AudioParam,
    private readonly context: BaseAudioContext,
    start: number,
  ) {
    this.course = constant(start);
    param.value = start;
  }
  value(): number {
    return valueAt(this.course, this.context.currentTime * 1000);
  }
  rampTo(value: number, ms: number): void {
    const t = this.context.currentTime;
    const now = t * 1000;
    this.course = rampTo(this.course, now, value, ms);
    this.param.cancelScheduledValues(t);
    this.param.setValueAtTime(valueAt(this.course, now), t);
    if (ms > 0) this.param.linearRampToValueAtTime(value, t + ms / 1000);
    else this.param.setValueAtTime(value, t);
  }
}

class WebBus implements Bus {
  constructor(
    readonly node: GainNode,
    readonly gain: Gain,
  ) {}
}

export function webMixer(context: BaseAudioContext, output: AudioNode): Mixer {
  const now = () => context.currentTime * 1000;
  const buffers = new WeakMap<Clip, AudioBuffer>();
  const made = new Set<AudioNode>();
  const timers = new Set<ReturnType<typeof setTimeout>>();
  const gainNode = (into: AudioNode, start: number) => {
    const node = context.createGain();
    node.connect(into);
    made.add(node);
    return { node, gain: new WebGain(node.gain, context, start) };
  };
  const target = (b: Bus) => {
    if (!(b instanceof WebBus)) throw new Error('A bus of another mixer');
    return b.node;
  };
  return {
    now,
    after(ms, f) {
      const t = setTimeout(() => {
        timers.delete(t);
        f();
      }, ms);
      timers.add(t);
      return () => {
        clearTimeout(t);
        timers.delete(t);
      };
    },
    async decode(bytes) {
      const buffer = await context.decodeAudioData(bytes);
      const clip: Clip = { durationMs: buffer.duration * 1000 };
      buffers.set(clip, buffer);
      return clip;
    },
    bus(into) {
      const { node, gain } = gainNode(into ? target(into) : output, 1);
      return new WebBus(node, gain);
    },
    play(clip, into, o) {
      const buffer = buffers.get(clip);
      if (!buffer) throw new Error('A clip of another mixer');
      const { node, gain } = gainNode(target(into), o.gain);
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.loop = o.loop;
      source.connect(node);
      const offset = o.loop ? (o.offsetMs % clip.durationMs) / 1000 : o.offsetMs / 1000;
      source.start(context.currentTime, offset);
      let stopped = false;
      const stop = () => {
        if (stopped) return;
        stopped = true;
        try {
          source.stop();
        } catch {
          // already ended
        }
        source.disconnect();
        node.disconnect();
        made.delete(node);
      };
      source.onended = () => !o.loop && stop();
      return { gain, clip, offsetMs: o.offsetMs, startedAt: now(), stop } satisfies Voice;
    },
    wake() {
      if ('resume' in context && context.state === 'suspended') void (context as AudioContext).resume();
    },
    dispose() {
      for (const t of timers) clearTimeout(t);
      timers.clear();
      for (const n of made) n.disconnect();
      made.clear();
    },
  };
}
