// What the window's outputs ask of the chat and the library (openspec add-draw-app, design.md § 15): the pipes already
// there — `upload`, `chat:send-image`, `addEmoji` and `addSticker` of the Stickers et emoji app — with their limits and their refusals said
// as they come. Each returns the error to say, or null once done.
import { request } from '../../../../app/net';
import { upload } from '../../../../app/upload';
import { addEmoji, addSticker } from '../../../stickers/library';

/** The picture in the chat, as a message of its own (a reply is the return path's job). */
export async function sendToChat(file: File): Promise<string | null> {
  const up = await upload('chat', file);
  if (!up.ok) return up.error;
  const r = await request('chat:send-image', { mediaId: up.value.id, text: '', replyTo: null, mentions: [] });
  return r.ok ? null : r.error;
}

/** The picture in the room's library (`kind`), under `name` for an emoji, a sticker sent to the chat too if asked. */
export async function addToLibrary(
  file: File,
  as: { kind: 'stickers'; send: boolean } | { kind: 'emoji'; name: string },
): Promise<string | null> {
  const r = as.kind === 'emoji' ? await addEmoji(file, as.name) : await addSticker(file, as.send);
  return r.ok ? null : r.error;
}
