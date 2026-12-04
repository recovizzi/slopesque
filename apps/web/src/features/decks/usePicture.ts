// The picture framed on a card (openspec: add-decks-app, « Cadrer une image de carte », « Un dos de carte »), the same
// for a trump (FrameSheet) and a back (BackEditor): the stored card's large version fetched once (where the framing
// starts, and what `restore` brings back), a file chosen, dropped or pasted in its place (framed in the centre), the
// frame moved and zoomed; `dirty` once anything changed. The stored card arriving late never undoes a change.
import { useEffect, useState } from 'react';
import type { DeckCard } from '@slopesque/shared';
import { useStore } from '../../app/store';
import { fromCard, fromFile, type Source } from './image';
import { CENTRED, type Framing } from './model';

interface State {
  src: Source | null;
  framing: Framing;
  dirty: boolean;
}

export function usePicture(card: DeckCard | undefined) {
  const [saved, setSaved] = useState<Source | null>(null),
    [pic, setPic] = useState<State>({ src: null, framing: CENTRED, dirty: false });
  useEffect(() => {
    if (!card) return;
    let live = true;
    void fromCard(card).then(s => {
      if (!live) return;
      if (typeof s === 'string') return useStore.getState().fail(s);
      setSaved(s);
      setPic(p => (p.dirty ? p : { src: s, framing: CENTRED, dirty: false }));
    });
    return () => {
      live = false;
    };
  }, [card]);
  return {
    ...pic,
    /** The stored picture (null for a card without one, or a new back). */
    saved,
    frame: (framing: Framing) => setPic(p => ({ ...p, framing, dirty: true })),
    /** A file in place of the picture: framed in the centre, or why it can't be (said). */
    choose: async (file: File) => {
      const s = await fromFile(file);
      if (typeof s === 'string') return useStore.getState().fail(s);
      setPic({ src: s, framing: CENTRED, dirty: true });
    },
    /** Back to the stored picture, its frame as stored (no picture for a new back). */
    restore: () => setPic({ src: saved, framing: CENTRED, dirty: false }),
  };
}
export type Picture = ReturnType<typeof usePicture>;
