// Listening to a sound of the list (openspec add-book-app, book-app « Un seul son du livre à la fois »; spec F-175,
// F-178b): ▶ plays it once through the panel's one output (`listenTo`), ⏸ pauses it in a fade, ▶ again goes on; another
// sound listened to stops it; its source in the header's player while it plays (`useBookSound`: the preview that starts
// pauses it, and it pauses the preview). Leaving the tab stops it. The page turn's choice listens the same way to its
// sound, the reader's own rustle included (`listenTo`, any bytes).
import type { Sound } from '@slopesque/book';
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { listenDetail, listenTo, useBookSound, type Listening } from '../sound';
import type { BookAssets } from '../session/assets';

export type ListenState = 'playing' | 'paused' | null;

/** What may be listened to: a sound of the book, or other bytes (the reader's rustle). */
export interface Heard {
  id: string;
  name: string;
  volume: number;
  bytes(): Promise<ArrayBuffer | null>;
}

export interface Listen {
  /** What the sound `id` is doing (null: not listened to). */
  state(id: string): ListenState;
  toggle(sound: Sound): void;
  toggleHeard(heard: Heard): void;
}

const NONE = () => () => undefined;

export function useListen(assets: BookAssets, title: string, say: (message: string) => void): Listen {
  const [now, setNow] = useState<{ sound: Heard; player: Listening } | null>(null);
  const asked = useRef(0);
  const player = now?.player ?? null;
  const state = useSyncExternalStore(player ? f => player.onChange(f) : NONE, () =>
    player ? (player.snapshot().paused ? 'paused' : 'playing') : null,
  );
  useEffect(() => {
    if (!now) return;
    let on = true;
    void now.player.done.then(() => on && setNow(n => (n === now ? null : n)));
    return () => {
      on = false;
      now.player.stop();
    };
  }, [now]);
  useEffect(
    () => () => {
      asked.current++;
    },
    [],
  );
  useBookSound(player, title, () => listenDetail(now?.sound.name ?? ''));

  const start = async (sound: Heard) => {
    const ask = ++asked.current;
    try {
      const bytes = await sound.bytes();
      if (!bytes) throw new Error('missing');
      const made = await listenTo(bytes, sound.volume);
      if (ask !== asked.current) return made?.stop();
      if (!made) return say('Ce navigateur ne joue pas de son ici.');
      setNow({ sound, player: made });
    } catch {
      if (ask === asked.current) say('Ce son ne se lit pas.');
    }
  };
  const toggleHeard = (sound: Heard) => {
    if (now?.sound.id === sound.id) return state === 'paused' ? now.player.play() : now.player.pause();
    setNow(null);
    void start(sound);
  };
  return {
    state: id => (now?.sound.id === id ? state : null),
    toggleHeard,
    toggle: s =>
      toggleHeard({
        id: s.id,
        name: s.name,
        volume: s.volume,
        bytes: async () => (await assets.blob(s.assetId))?.arrayBuffer() ?? null,
      }),
  };
}
