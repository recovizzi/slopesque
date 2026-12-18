// The hook a host of a book sound uses (the preview, the list of sounds): its source in the header's player while it
// lives (`bookSource`), paused when the panel is hidden or the tab left (`onAway`) or when another app takes the stage.
import { useEffect, useRef } from 'react';
import { away, onAway } from '../../../lib/panel-shown';
import { useAppShown } from '../../apps/api';
import { bookSource, type BookSource, type BookSoundPlayer } from './source';

/** What the header says plays: the preview and its ambience, or a sound of the list. */
export const previewDetail = (ambianceName: string | null) =>
  ambianceName ? `Aperçu · ambiance ${ambianceName}` : 'Aperçu';
export const listenDetail = (name: string) => `Écoute · ${name}`;

/** `player`: null while there is none; `detail`: read at each change of the player. */
export function useBookSound(player: BookSoundPlayer | null, title: string, detail: () => string): void {
  const shown = useAppShown('book');
  const source = useRef<BookSource | null>(null);
  const describe = useRef(detail);
  useEffect(() => {
    describe.current = detail;
  });
  useEffect(() => {
    if (!player) return;
    const s = bookSource(player, { title, detail: () => describe.current() });
    source.current = s;
    const stop = onAway(() => s.away(away()));
    return () => {
      stop();
      s.dispose();
      source.current = null;
    };
  }, [player, title]);
  useEffect(() => {
    if (!shown) source.current?.away(true);
  }, [shown]);
}
