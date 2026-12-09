// The creations a room may show (openspec: add-decks-app, « Apparence des cartes dans Partie »): asked when the host's
// lists or the others' reading of them are shown, and again when the host's choice changes — never pushed to the
// whole table. Each one's creator as the room names him (« Toi » for me), in his colour.
import { useEffect, useState } from 'react';
import type { DeckKind, LookChoice, RoomDeckView } from '@slopesque/shared';
import { request } from '../../app/net';
import { useStore } from '../../app/store';
import { hueColor } from '@slopesque/engines';

const NONE: LookChoice = { trumps: null, back: null, bots: null };

/** The host's choice (null: Classique). */
export const useLookChoice = () => useStore(s => s.room?.cards.settings.look) ?? NONE;

/** The room's creations, null until read. */
export function useRoomDecks(): RoomDeckView[] | null {
  const choice = useLookChoice(),
    key = `${choice.trumps}|${choice.back}|${choice.bots}`;
  const [list, setList] = useState<RoomDeckView[] | null>(null);
  useEffect(() => {
    let live = true;
    void request('deck:list-room').then(r => {
      if (live) setList(r.ok ? r.value : []);
    });
    return () => {
      live = false;
    };
  }, [key]);
  return list;
}

export const ofKind = (list: RoomDeckView[] | null, kind: DeckKind) => (list ?? []).filter(d => d.kind === kind);

/** A creator as the room shows him: his name (« Toi » for me) and his colour. */
export function useOwner() {
  const members = useStore(s => s.room?.members),
    me = useStore(s => s.account?.id);
  return (owner: string) => {
    const m = members?.find(x => x.id === owner);
    return {
      name: owner === me ? 'Toi' : (m?.name ?? 'Un joueur'),
      full: m?.name ?? 'un joueur',
      color: hueColor(m?.hue ?? 0),
    };
  };
}
