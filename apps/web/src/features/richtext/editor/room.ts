// What the document editor reads of its surroundings, given by its host (openspec add-proposals-app, design decision
// 1) rather than imported: the room's members for the « @ » suggestions (`mentions`, which already knows me, the
// special mentions the profile offers, the activity), its emoji (the « : » suggestions, an emoji's picture), its
// stickers (the sticker picker), whether the server is there, where a picture is uploaded and where a refusal is said.
// The host builds it with `useRoomForEditor` (richtext/room-source.ts) and passes it as the `room` prop; the editor
// reads it here only. A host outside a room would give another one.
import { createContext, useContext } from 'react';
import type { StickerView, UploadResult } from '@slopesque/shared';
import type { UploadUsage } from '../../../app/upload';
import type { CustomEmoji, Suggestion } from '../../../lib/emoji';

export interface EditorRoom {
  /** The room's custom emoji, as the chat reads them. */
  emoji: CustomEmoji[];
  stickers: StickerView[];
  /** Connected to the server. */
  online: boolean;
  /** The « @ » suggestions for what is typed after it (`specials`: « @everyone » / « @activity » first), 6 at most;
   *  none outside a room. */
  mentions: (query: string, specials: boolean) => Suggestion[];
  /** A picture sent to the server under the editor's usage; a usage of null (a book's profile): kept by the host
   *  itself (on the device), its result the same. */
  upload: (usage: UploadUsage | null, file: Blob) => Promise<UploadResult>;
  /** A refusal said to the player (a toast). */
  fail: (message: string) => void;
}

const RoomContext = createContext<EditorRoom | null>(null);
export const EditorRoomProvider = RoomContext.Provider;

/** The editor's room (inside its EditorRoomProvider, which DocEditor mounts). */
export function useEditorRoom(): EditorRoom {
  const room = useContext(RoomContext);
  if (!room) throw new Error('useEditorRoom outside a DocEditor');
  return room;
}

export const useRoomEmoji = () => useEditorRoom().emoji;
export const useRoomStickers = () => useEditorRoom().stickers;
export const useOnline = () => useEditorRoom().online;

/** The « @ » suggestions for what is typed after it, the special ones offered when `specials`. */
export function useMentions(specials: boolean): (query: string) => Suggestion[] {
  const { mentions } = useEditorRoom();
  return query => mentions(query, specials);
}
