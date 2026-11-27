// The room's players as the views show them: a name (« Toi » for me), a hue and its colour, with one fallback for a
// player the room doesn't know (left, or not loaded yet). It reads the store, so it lives in app/: the library's pieces
// (Avatar, PlayerName, PlayerRow…) get these values through their props.
import { DEFAULT_HUES, hueColor } from '@slopesque/engines';
import type { AccountView, MemberView } from '@slopesque/shared';
import { useMemo } from 'react';
import { useStore } from './store';

/** The hue of a player the room doesn't know (and mine before I have one): the first default hue, a blue. */
export const DEFAULT_HUE = DEFAULT_HUES[0];

export interface Players {
  /** My account's id ('' before the account is known). */
  me: string;
  hostId: string | null;
  /** The room's members, by id. */
  members: ReadonlyMap<string, MemberView>;
  /** « Toi » for me, else the member's name, else `unknown` (« ? » by default: a robot's name, for one). */
  name: (id: string | null | undefined, unknown?: string) => string;
  /** The member's hue; mine from my account before the room knows me; else DEFAULT_HUE. */
  hue: (id: string | null | undefined) => number;
  /** The colour of that hue (hueColor). */
  color: (id: string | null | undefined) => string;
  isMe: (id: string | null | undefined) => boolean;
  isHost: (id: string | null | undefined) => boolean;
}

/** The players of a room (pure: the hook below gives it the store's values). */
export function players(
  list: readonly MemberView[],
  account: Pick<AccountView, 'id' | 'hue'> | null,
  hostId: string | null,
): Players {
  const members = new Map(list.map(m => [m.id, m])),
    me = account?.id ?? '';
  const isMe = (id: string | null | undefined) => !!id && id === me;
  const hue = (id: string | null | undefined) =>
    (id ? members.get(id)?.hue : undefined) ?? (isMe(id) ? account?.hue : null) ?? DEFAULT_HUE;
  return {
    me,
    hostId,
    members,
    name: (id, unknown = '?') => (isMe(id) ? 'Toi' : ((id ? members.get(id)?.name : undefined) ?? unknown)),
    hue,
    color: id => hueColor(hue(id)),
    isMe,
    isHost: id => !!id && id === hostId,
  };
}

const NONE: MemberView[] = [];

/** The room's players, from the store: computed again when the members, my account or the host change. */
export function usePlayers(): Players {
  const list = useStore(s => s.room?.members ?? NONE),
    account = useStore(s => s.account),
    hostId = useStore(s => s.room?.hostId ?? null);
  return useMemo(() => players(list, account, hostId), [list, account, hostId]);
}
