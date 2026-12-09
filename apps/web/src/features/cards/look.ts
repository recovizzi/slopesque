// The cards' look at this table as this panel shows it (openspec add-decks-app, design § 10): the snapshot of the
// host's choice the server sends with the table (`look`, read again at each deal), or Classique everywhere when this
// device asked for it (« Toujours voir les cartes Classique »). The same object while it doesn't change (`stable`: the
// table's views come anew with each event): the cards drawn with it are drawn again only when it does.
import { useMemo } from 'react';
import type { CardPicture, CardsLook, RoomDeckView } from '@slopesque/shared';
import { useStore } from '../../app/store';

const CLASSIC: CardsLook = { trumps: null, back: null, bots: null };

/** The look last given and the one kept for it: a look equal to the one kept is the one kept. */
let given: CardsLook = CLASSIC,
  kept: CardsLook = CLASSIC;
/** `look`, or the same object as before while it is equal (its cards are not drawn again). */
export function stable(look: CardsLook): CardsLook {
  if (look === given) return kept;
  given = look;
  if (JSON.stringify(look) !== JSON.stringify(kept)) kept = look;
  return kept;
}

/** The trumps' pictures (« 0 » the Excuse … « 21 ») and the back the table shows (null: Classique); the robots'
 *  names are the seats' own (the server's). */
export const useTableLook = (): CardsLook =>
  useStore(s => stable(s.device.classicCards ? CLASSIC : (s.room?.cards.look ?? CLASSIC)));

/** A creation's pictures by card (the trumps'). */
export const picturesOf = (d: RoomDeckView | null): Record<string, CardPicture> => d?.cards ?? {};

/** The table's pictures of the trumps by number (« 0 » the Excuse … « 21 »), the same object while they don't change. */
export function useTrumpArt(): Record<string, CardPicture> {
  const { trumps } = useTableLook();
  return useMemo(() => picturesOf(trumps), [trumps]);
}
