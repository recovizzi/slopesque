// Listening to a file before it is in the book (the import window's small player, R4-07): an <audio> its host renders
// (`media`, spread on it), the file given by an object URL made here and let go when the file changes or the window
// closes — the sound stopping with it, as its host stops it when the import starts —, at the panel's master volume (a
// media element of its own plays at `masterGain` of Slopesque's volume, muting included). It is a book sound like a
// sound of the list (`useBookSound`: playing it pauses the preview or the list's sound, the panel hidden pauses it, the
// header's player says it).
import { masterGain } from '@slopesque/shared';
import { useEffect, useMemo, useState } from 'react';
import { useSound } from '../../sound/store';
import type { BookSoundPlayer } from './source';
import { listenDetail, useBookSound } from './use-book-sound';

export interface FilePlayer {
  /** The props of the <audio> the host renders. */
  media: {
    ref(el: HTMLAudioElement | null): void;
    preload: 'metadata';
    onPlay(): void;
    onPause(): void;
    onTimeUpdate(): void;
    onDurationChange(): void;
    onError(): void;
  };
  playing: boolean;
  /** Seconds. */
  position: number;
  /** Seconds; 0 while unknown. */
  duration: number;
  /** The browser can't play it. */
  failed: boolean;
  toggle(): void;
  pause(): void;
  seek(seconds: number): void;
}

interface MediaControl extends BookSoundPlayer {
  /** The file played from now (an object URL); the function returned stops it and lets it go. */
  load(file: Blob): () => void;
  volume(gain: number): void;
  seek(seconds: number): void;
  toggle(): void;
}

/** A media element driven from outside React's state, and a book sound of the header's player. */
function mediaControl(el: HTMLAudioElement): MediaControl {
  const play = () => void el.play().catch(() => undefined);
  return {
    snapshot: () => ({ started: true, paused: el.paused, audible: !el.paused }),
    play,
    pause: () => el.pause(),
    onChange(f) {
      const events = ['play', 'pause', 'ended'] as const;
      events.forEach(e => el.addEventListener(e, f));
      return () => events.forEach(e => el.removeEventListener(e, f));
    },
    load(file) {
      const url = URL.createObjectURL(file);
      el.src = url;
      return () => {
        el.pause();
        el.removeAttribute('src');
        el.load();
        URL.revokeObjectURL(url);
      };
    },
    volume: gain => void (el.volume = gain),
    seek: seconds => void (el.currentTime = seconds),
    toggle: () => (el.paused ? play() : el.pause()),
  };
}

const finite = (n: number) => (Number.isFinite(n) ? n : 0);

/** `file`: what is played (null: nothing yet); `title`: the book's; `name`: what the header's player says. */
export function useFilePlayer(file: Blob | null, title: string, name: string): FilePlayer {
  const [el, setEl] = useState<HTMLAudioElement | null>(null);
  const [state, setState] = useState({ playing: false, position: 0, duration: 0, failed: false });
  const gain = useSound(s => masterGain(s.settings));
  const control = useMemo(() => el && mediaControl(el), [el]);
  useEffect(() => (control && file ? control.load(file) : undefined), [control, file]);
  useEffect(() => control?.volume(gain), [control, gain]);
  useBookSound(control, title, () => listenDetail(name));
  const read = () =>
    el && setState(s => ({ ...s, playing: !el.paused, position: el.currentTime, duration: finite(el.duration) }));
  return {
    media: {
      ref: setEl,
      preload: 'metadata',
      onPlay: read,
      onPause: read,
      onTimeUpdate: read,
      onDurationChange: read,
      onError: () => setState(s => ({ ...s, playing: false, failed: true })),
    },
    ...state,
    toggle: () => control?.toggle(),
    pause: () => control?.pause(),
    seek: seconds => {
      control?.seek(seconds);
      read();
    },
  };
}
