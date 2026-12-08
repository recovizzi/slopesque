// The editor's room, as the shell has it (editor/room.ts is the contract): what a host of the document editor gives
// as its `room` prop — the members and emoji of the room, its stickers, the connection, the upload and the toast of
// the panel. A host outside a room would write another one.
import { useMemo } from 'react';
import type { StickerView } from '@slopesque/shared';
import { usePlayers } from '../../app/players';
import { useCustomEmoji } from '../../app/session';
import { useStore } from '../../app/store';
import { upload } from '../../app/upload';
import { activityHint, mentionSuggestions, specialSuggestions } from '../../lib/mentions';
import type { EditorRoom } from './editor/room';

const NONE: StickerView[] = [];

export function useRoomForEditor(): EditorRoom {
  const emoji = useCustomEmoji(),
    stickers = useStore(s => s.room?.stickers ?? NONE),
    online = useStore(s => s.conn === 'ok'),
    room = useStore(s => s.room),
    fail = useStore(s => s.fail),
    { me } = usePlayers();
  return useMemo(
    () => ({
      emoji,
      stickers,
      online,
      mentions: (query, specials) =>
        room
          ? [
              ...(specials ? specialSuggestions(query, activityHint(room, me)) : []),
              ...mentionSuggestions(query, room.members, me),
            ].slice(0, 6)
          : [],
      upload,
      fail,
    }),
    [emoji, stickers, online, room, me, fail],
  );
}
