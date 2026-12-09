// The confirmations of the library: asked first when the action needs it (Confirms.tsx `asksFirst`), else done at once.
import { useState } from 'react';
import { removeItem, renameEmoji } from './actions';
import { asksFirst, type ConfirmAsked } from './Confirms';
import type { LibraryView } from './useLibraryView';

export function useLibraryAsk(view: LibraryView, me: string) {
  const [asked, setAsked] = useState<ConfirmAsked | null>(null),
    [acting, setActing] = useState(false);
  /** A confirmation's « yes », or a rename of my own emoji at once. */
  async function act(a: ConfirmAsked) {
    setActing(true);
    if (a.what === 'rename') {
      const error = await renameEmoji(a.it.id, a.to);
      view.setRenaming(error ? { name: a.to, error } : null);
    } else if (await removeItem(a.tab, a.it.id)) view.open(null);
    setActing(false);
    setAsked(null);
  }
  const ask = (a: ConfirmAsked) => (asksFirst(a, me) ? setAsked(a) : void act(a));
  return { asked, acting, act, ask, cancel: () => setAsked(null) };
}
