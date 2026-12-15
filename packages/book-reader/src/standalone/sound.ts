// The sound of a downloaded or published book: its audio on a context of its own, its control among the reader's,
// the first gesture that starts it, the reader's volume remembered (`localStorage`, silently without it), the pause
// when the tab is left and the ambience back on return (spec F-176, F-176c, F-177). Nothing for a silent book.
import { attachAudio, type AudioTestHost } from '../audio/attach.js';
import type { AudioHost, BookAudio } from '../audio/book-audio.js';
import { mountSoundControl } from '../audio/control.js';
import { onFirstGesture } from '../audio/gesture.js';
import { soundBytes } from '../book/manifest.js';
import type { EngineBook } from '../book/source.js';
import type { EngineEvent } from '../engine/types.js';

export interface ReaderSound {
  readonly audio: BookAudio;
  readonly control: HTMLElement;
  dispose(): void;
}

const keyOf = (b: EngineBook) => `mph-sound:${b.title}|${b.author}`;

/** The reader's volume for this book, if remembered. */
export function remembered(b: EngineBook): { volume: number; muted: boolean } | null {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(keyOf(b)) ?? 'null');
    if (typeof v !== 'object' || v === null || !('volume' in v) || !('muted' in v)) return null;
    const { volume, muted } = v;
    return typeof volume === 'number' && typeof muted === 'boolean' ? { volume, muted } : null;
  } catch {
    return null;
  }
}

function remember(b: EngineBook, s: { volume: number; muted: boolean }): void {
  try {
    localStorage.setItem(keyOf(b), JSON.stringify(s));
  } catch {
    // no storage (a private window, a policy): the volume is not kept
  }
}

/** `started`: the sound had started already (the 2D reader taking over from the 3D one). */
export function mountReaderSound(
  host: AudioHost & Partial<AudioTestHost>,
  book: EngineBook,
  base: string | null,
  started = false,
): ReaderSound | null {
  const sound = book.sound;
  if (!sound) return null;
  const kept = remembered(book);
  const audio = attachAudio(host, {
    sound,
    load: src => soundBytes(src, base),
    volume: kept?.volume,
    muted: kept?.muted,
    resumeOnReturn: true,
  });
  if (!audio) return null;
  const control = mountSoundControl(book.lang, audio, window);
  const unlisten = onFirstGesture(window, control.element, () => audio.start());
  let last = kept ?? { volume: audio.volume, muted: audio.muted };
  const stop = audio.onChange(() => {
    const now = { volume: audio.volume, muted: audio.muted };
    if (now.volume === last.volume && now.muted === last.muted) return;
    last = now;
    remember(book, now);
  });
  if (started) audio.start();
  return {
    audio,
    control: control.element,
    dispose() {
      unlisten();
      stop();
      control.dispose();
      audio.dispose();
    },
  };
}

/** The 2D reader as the audio's host: it is always arrived; it says when its spread changes, when it is left. */
export function flatHost(place: () => number[]): AudioHost & { send(e: EngineEvent): void } {
  const listeners = new Set<(e: EngineEvent) => void>();
  return {
    arrived: true,
    place,
    on(l) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    send(e) {
      for (const l of listeners) l(e);
    },
  };
}
