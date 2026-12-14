// The editor's room, as the shell has it (editor/room.ts is the contract): what a host of the document editor gives
// as its `room` prop — the members and emoji of the room, its stickers, the connection, the upload and the toast of
// the panel. A host outside a room would write another one.
import { useMemo } from 'react';
import type { StickerView } from '@slopesque/shared';
import { usePlayers } from '../../app/players';
import { useCustomEmoji } from '../../app/session';
import { useStore } from '../../app/store';
import { upload } from '../../app/upload';
import type { UploadResult } from '@slopesque/shared';
import { activityHint, mentionSuggestions, specialSuggestions } from '../../lib/mentions';
import type { EditorRoom } from './editor/room';

const NONE: StickerView[] = [];
/** A picture with no usage: the room's upload sends only to the server (a book's host keeps its own). */
const KEPT_NOWHERE: UploadResult = { ok: false, error: 'Cette image ne peut pas être envoyée ici.' };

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
      upload: (usage, file) => (usage ? upload(usage, file) : Promise.resolve<UploadResult>(KEPT_NOWHERE)),
      fail,
    }),
    [emoji, stickers, online, room, me, fail],
  );
}
