// The cards' look at this table as this panel shows it (openspec add-decks-app, design § 10): the snapshot of the
// host's choice the server sends with the table (`look`, read again at each deal), or Classique everywhere when this
// device asked for it (« Toujours voir les cartes Classique »). The same object while it doesn't change: the cards
// drawn with it are drawn again only when it does.
import { useMemo } from 'react';
import type { CardPicture, CardsLook, RoomDeckView } from '@slopesque/shared';
import { useStore } from '../../app/store';

const CLASSIC = 'null';

/** The trumps' pictures (« 0 » the Excuse … « 21 ») and the back the table shows (null: Classique); the robots'
 *  names are the seats' own (the server's). */
export function useTableLook(): CardsLook {
  const key = useStore(s => (s.device.classicCards ? CLASSIC : JSON.stringify(s.room?.cards.look ?? null)));
  return useMemo(() => (JSON.parse(key) as CardsLook | null) ?? { trumps: null, back: null, bots: null }, [key]);
}

/** A creation's pictures by card (the trumps'). */
export const picturesOf = (d: RoomDeckView | null): Record<string, CardPicture> => d?.cards ?? {};
