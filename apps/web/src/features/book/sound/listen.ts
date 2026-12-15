// Listening to one sound of the book (the ▶ of the list of sounds, spec F-175, F-178b): decoded and played through the
// panel's one output (`audioContext()` / `soundOutput()`: the master volume applies), at the sound's relative volume,
// once. It is a book sound like the preview (`bookSource`): starting it pauses the preview, and the other way round;
// its pause and its return fade in 300 ms, from where it was.
import { audioContext, soundOutput } from '../../../lib/sound-output';
import type { BookSoundPlayer } from './source';

export const LISTEN_FADE_MS = 300;

export interface Listening extends BookSoundPlayer {
  /** Stopped for good (the list closed, another sound listened to). */
  stop(): void;
  /** The sound came to its end (or was stopped). */
  readonly done: Promise<void>;
}

/** The sound's bytes played once; null where the panel has no Web Audio. Rejects when they can't be decoded. */
export async function listenTo(bytes: ArrayBuffer, volume: number): Promise<Listening | null> {
  const context = audioContext();
  const output = soundOutput();
  if (!context || !output) return null;
  const buffer = await context.decodeAudioData(bytes);
  void context.resume();
  const gain = context.createGain();
  gain.connect(output);
  const listeners = new Set<() => void>();
  const changed = () => listeners.forEach(f => f());
  let source: AudioBufferSourceNode | null = null;
  let startedAt = 0;
  let offset = 0;
  let paused = false;
  let ended = false;
  let finish: () => void = () => undefined;
  const done = new Promise<void>(r => (finish = r));
  const ramp = (to: number) => {
    const t = context.currentTime;
    gain.gain.cancelScheduledValues(t);
    gain.gain.setValueAtTime(gain.gain.value, t);
    gain.gain.linearRampToValueAtTime(to, t + LISTEN_FADE_MS / 1000);
  };
  const begin = () => {
    const s = context.createBufferSource();
    s.buffer = buffer;
    s.connect(gain);
    s.onended = () => {
      if (source !== s || paused) return;
      ended = true;
      source = null;
      finish();
      changed();
    };
    gain.gain.setValueAtTime(offset ? 0 : volume, context.currentTime);
    if (offset) ramp(volume);
    s.start(context.currentTime, offset);
    startedAt = context.currentTime - offset;
    source = s;
  };
  const halt = (fade: boolean) => {
    const s = source;
    if (!s) return;
    source = null;
    offset = context.currentTime - startedAt;
    if (!fade) return s.stop();
    ramp(0);
    s.stop(context.currentTime + LISTEN_FADE_MS / 1000);
  };
  begin();
  return {
    done,
    snapshot: () => ({ started: true, paused: paused || ended, audible: !paused && !ended }),
    play() {
      if (!paused || ended) return;
      paused = false;
      begin();
      changed();
    },
    pause() {
      if (paused || ended) return;
      paused = true;
      halt(true);
      changed();
    },
    stop() {
      if (ended) return;
      halt(false);
      ended = true;
      gain.disconnect();
      finish();
      changed();
    },
    onChange(f) {
      listeners.add(f);
      return () => listeners.delete(f);
    },
  };
}
