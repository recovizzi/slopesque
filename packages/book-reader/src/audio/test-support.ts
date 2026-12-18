// Test helpers of the audio (excluded from the build): a fake engine that says where the reader is and sends its
// events, sounds of known lengths, the virtual mixer on a clock the test moves.
import type { ManifestSound, SlotCue } from '@slopesque/book/sound';
import type { EngineEvent } from '../engine/types.js';
import { BookAudio, type BookAudioOptions } from './book-audio.js';
import type { Clip } from './types.js';
import { virtualMixer, type VirtualMixer, type VirtualVoice } from './virtual-mixer.js';

export class FakeHost {
  arrived = true;
  slots: number[] = [1];
  private readonly listeners = new Set<(e: EngineEvent) => void>();
  on(l: (e: EngineEvent) => void) {
    this.listeners.add(l);
    return () => this.listeners.delete(l);
  }
  place() {
    return this.slots;
  }
  emit(e: EngineEvent) {
    for (const l of this.listeners) l(e);
  }
  /** The reader is now there. */
  go(...slots: number[]) {
    this.slots = slots;
    this.emit({ type: 'place', slots });
  }
}

/** Sounds by id and length (ms): a source says both (`<id>:<ms>`). */
export function soundOf(
  cues: SlotCue[],
  lengths: Record<string, number>,
  o: Partial<ManifestSound> = {},
): ManifestSound {
  return {
    sounds: Object.entries(lengths).map(([id, ms]) => ({
      id,
      src: `${id}:${ms}`,
      kind: ms > 20_000 ? 'ambiance' : 'effect',
      volume: 1,
    })),
    cues,
    crossfadeMs: 2000,
    duckRatio: 0.6,
    effectQueueMax: 3,
    pageTurnSound: false,
    pageTurnSoundId: null,
    defaultVolume: 1,
    ...o,
  };
}

export const cue = (pageIndex: number, o: Partial<SlotCue> = {}): SlotCue => ({
  pageIndex,
  ambiance: null,
  silence: false,
  effect: null,
  ...o,
});

const decoder = new TextDecoder();

export interface Rig {
  host: FakeHost;
  mixer: VirtualMixer;
  audio: BookAudio;
  loaded: string[];
  /** The clock moved by `ms`, the promises settled. */
  wait(ms?: number): Promise<void>;
  /** The voices of a sound (by its id; `turn`: the page-turn noise), in the order they started. */
  voices(id: string): VirtualVoice[];
}

export async function rig(
  sound: ManifestSound,
  o: Partial<BookAudioOptions> = {},
  setup: (h: FakeHost) => void = () => undefined,
): Promise<Rig> {
  const host = new FakeHost();
  setup(host);
  const loaded: string[] = [];
  // a sound's bytes are its source's text (the page-turn noise's, an MP3: `turn`, 400 ms)
  const names = new WeakMap<Clip, string>();
  const mixer = virtualMixer(bytes => {
    const [id = 'turn', ms = '400'] = /^[\w-]+:\d+$/.test(decoder.decode(bytes))
      ? decoder.decode(bytes).split(':')
      : [];
    const clip = { durationMs: Number(ms) };
    names.set(clip, id);
    return Promise.resolve(clip);
  });
  const load = (src: string) => {
    loaded.push(src);
    return Promise.resolve(new TextEncoder().encode(src).buffer);
  };
  const audio = new BookAudio(host, { mixer, sound, load, resumeOnReturn: true, ...o });
  const settle = () => new Promise(r => setTimeout(r, 0));
  const wait = async (ms = 0) => {
    await settle();
    mixer.advanceTo(mixer.now() + ms);
    await settle();
  };
  await wait();
  const voices = (id: string) => mixer.voices.filter(v => names.get(v.clip) === id);
  return { host, mixer, audio, loaded, wait, voices };
}
