// The mixer of the test mode (spec T-275): no sound comes out; a clock the test moves (`advanceTo`, the engine's
// clock), the timers run on it, each gain is a course read at it. What plays is kept, so the tests read the fades, the
// ducking, the loops and the queue as they would sound.
import { constant, rampTo, valueAt, type Automation } from './automation.js';
import type { Bus, Clip, Gain, Mixer, Voice } from './types.js';

export class CourseGain implements Gain {
  course: Automation;
  constructor(
    private readonly clock: () => number,
    start: number,
  ) {
    this.course = constant(start);
  }
  value(): number {
    return valueAt(this.course, this.clock());
  }
  rampTo(value: number, ms: number): void {
    this.course = rampTo(this.course, this.clock(), value, ms);
  }
}

export interface VirtualVoice extends Voice {
  readonly gain: CourseGain;
  readonly loop: boolean;
  readonly into: Bus;
  stoppedAt: number | null;
}

export interface VirtualMixer extends Mixer {
  advanceTo(now: number): void;
  /** Every voice started, in order. */
  readonly voices: readonly VirtualVoice[];
  readonly woken: boolean;
}

/** `decode`: how long a sound lasts from its bytes (the tests' fake sounds; in a browser, an offline context). */
export function virtualMixer(decode: (bytes: ArrayBuffer) => Promise<Clip>, start = 0): VirtualMixer {
  let time = start;
  let woken = false;
  let timers: { at: number; f: () => void }[] = [];
  const voices: VirtualVoice[] = [];
  const clock = () => time;
  return {
    now: clock,
    get voices() {
      return voices;
    },
    get woken() {
      return woken;
    },
    advanceTo(now) {
      // the timers due, in their order (one may plan another, due at once)
      for (;;) {
        const due = timers.filter(t => t.at <= now).sort((a, b) => a.at - b.at)[0];
        if (!due) break;
        timers = timers.filter(t => t !== due);
        time = Math.max(time, due.at);
        due.f();
      }
      time = Math.max(time, now);
    },
    after(ms, f) {
      const t = { at: time + ms, f };
      timers.push(t);
      return () => {
        timers = timers.filter(x => x !== t);
      };
    },
    decode,
    bus: () => ({ gain: new CourseGain(clock, 1) }),
    play(clip, into, o) {
      const v: VirtualVoice = {
        gain: new CourseGain(clock, o.gain),
        clip,
        into,
        loop: o.loop,
        offsetMs: o.offsetMs,
        startedAt: time,
        stoppedAt: null,
        stop() {
          v.stoppedAt ??= time;
        },
      };
      voices.push(v);
      return v;
    },
    wake() {
      woken = true;
    },
    dispose() {
      timers = [];
    },
  };
}

/** A clip's length read by the browser without playing it (the test mode of the reader and the studio). */
export async function offlineDecode(bytes: ArrayBuffer): Promise<Clip> {
  const context = new OfflineAudioContext(1, 1, 44_100);
  const b = await context.decodeAudioData(bytes);
  return { durationMs: b.duration * 1000 };
}
