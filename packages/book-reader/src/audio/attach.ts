// A book's audio attached to an engine, as each host wants it: in Slopesque's panel, the context and the output it is
// given (`audioContext()` / `soundOutput()`: one output, the master volume applies); in a downloaded or published book,
// a context of its own and its `destination`; in test mode, the virtual mixer on the engine's clock (its state on the
// test API: `getAudio()`). Null where the browser has no Web Audio.
import type { ManifestSound } from '@slopesque/book/sound';
import { BookAudio, type AudioHost } from './book-audio.js';
import type { AudioSnapshot, Clip } from './types.js';
import { offlineDecode, virtualMixer } from './virtual-mixer.js';
import { webMixer } from './web-mixer.js';

export interface AttachOptions {
  sound: ManifestSound;
  load(src: string): Promise<ArrayBuffer>;
  /** The context and the node to play through; absent: a context of its own. */
  output?: { context: AudioContext; node: AudioNode } | null;
  volume?: number;
  muted?: boolean;
  resumeOnReturn: boolean;
}

/** An engine in test mode: its clock, and where the test API reads the audio. */
export interface AudioTestHost {
  readonly test: boolean;
  readonly clock: number;
  audioProbe: (() => AudioSnapshot) | null;
}

/** A clip's length when the browser can't say (no offline context): the test mode still runs. */
const guessDecode = (): Promise<Clip> => Promise.resolve({ durationMs: 1000 });

export function attachAudio(engine: AudioHost & Partial<AudioTestHost>, o: AttachOptions): BookAudio | null {
  const options = { sound: o.sound, load: o.load, volume: o.volume, muted: o.muted, resumeOnReturn: o.resumeOnReturn };
  if (engine.test) {
    const mixer = virtualMixer(
      typeof OfflineAudioContext === 'undefined' ? guessDecode : offlineDecode,
      engine.clock ?? 0,
    );
    const follow = engine.on(e => e.type === 'time' && mixer.advanceTo(e.now));
    const cleanup = () => {
      follow();
      engine.audioProbe = null;
    };
    const audio = new BookAudio(engine, { ...options, mixer, cleanup });
    engine.audioProbe = () => audio.snapshot();
    return audio;
  }
  if (o.output) return new BookAudio(engine, { ...options, mixer: webMixer(o.output.context, o.output.node) });
  if (typeof AudioContext === 'undefined') return null;
  const context = new AudioContext();
  const cleanup = () => void context.close();
  return new BookAudio(engine, { ...options, mixer: webMixer(context, context.destination), cleanup });
}
