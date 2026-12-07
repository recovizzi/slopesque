// What a feature reads of the session (store.ts): the room I'm in, my saved rooms, the key of the room — one hook per
// reading, so that a component takes the narrowest value it needs and the shape of the state can change in one place.
// A fallback is a constant (the same array every time: a selector that built a new one would loop).
import type { EmojiView, RoomState, SavedRoom, StickerView } from '@slopesque/shared';
import { useMemo } from 'react';
import type { CustomEmoji } from '../lib/emoji';
import { useStore } from './store';

const NO_STICKERS: StickerView[] = [];
const NO_EMOJI: EmojiView[] = [];
const NO_ROOMS: SavedRoom[] = [];

/** The room, for what is mounted only inside one (an activity's stage, the room's settings). */
export const useInRoom = (): RoomState => useStore(s => s.room)!;

/** The key of the room I'm in (undefined: none). */
export const useRoomKey = () => useStore(s => s.room?.room.key);

/** The room's stickers, and its custom emoji (none outside a room). */
export const useRoomStickers = () => useStore(s => s.room?.stickers ?? NO_STICKERS);
export const useRoomEmoji = () => useStore(s => s.room?.emoji ?? NO_EMOJI);
/** The room's custom emoji as the text and the pickers read them (`by`: '' for a creator not known). */
export function useCustomEmoji(): CustomEmoji[] {
  const emoji = useRoomEmoji();
  return useMemo(() => emoji.map(e => ({ name: e.name, url: e.url, by: e.by ?? '' })), [emoji]);
}

/** The rooms saved with my account (none before it is known). */
export const useSavedRooms = () => useStore(s => s.account?.rooms ?? NO_ROOMS);
