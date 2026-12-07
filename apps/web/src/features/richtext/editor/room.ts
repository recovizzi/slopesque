// What the document editor reads of the room, in this one file (openspec add-proposals-app, design decision 1): its
// members and my id (the « @ » suggestions, with « @everyone » / « @activity » when the profile offers them), its emoji
// (the « : » suggestions, an emoji's picture), its stickers (the sticker picker), and whether the server is there. A
// host outside a room would change this file only.
import { usePlayers } from '../../../app/players';
import { useCustomEmoji } from '../../../app/session';
import { useStore } from '../../../app/store';
import type { Suggestion } from '../../../lib/emoji';
import { activityHint, mentionSuggestions, specialSuggestions } from '../../../lib/mentions';

const NONE: never[] = [];

/** The room's custom emoji, as the chat reads them. */
export const useRoomEmoji = useCustomEmoji;

/** The room's stickers. */
export const useRoomStickers = () => useStore(s => s.room?.stickers ?? NONE);

/** Connected to the server. */
export const useOnline = () => useStore(s => s.conn === 'ok');

/** The « @ » suggestions for what is typed after it: the special mentions first (`specials`), then the members (me
 *  left out), 6 at most; none outside a room. */
export function useMentions(specials: boolean): (query: string) => Suggestion[] {
  const room = useStore(s => s.room),
    { me } = usePlayers();
  return query =>
    room
      ? [
          ...(specials ? specialSuggestions(query, activityHint(room, me)) : []),
          ...mentionSuggestions(query, room.members, me),
        ].slice(0, 6)
      : [];
}
