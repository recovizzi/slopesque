// What the window's outputs ask of the chat and the library (openspec add-draw-app, design.md § 15): the pipes already
// there — `upload`, `chat:media`, `addPending` of the Stickers et emoji app — with their limits and their refusals said
// as they come. Each returns the error to say, or null once done.
import { request } from '../../../../app/net';
import { upload } from '../../../../app/upload';
import type { Pending } from '../../../stickers/model';
import { addPending } from '../../../stickers/actions';

/** The picture in the chat, as a message of its own (a reply is the return path's job). */
export async function sendToChat(file: File): Promise<string | null> {
  const up = await upload('chat', file);
  if (!up.ok) return up.error;
  const r = await request('chat:media', { mediaId: up.value.id, text: '', replyTo: null, mentions: [] });
  return r.ok ? null : r.error;
}

/** The picture in the room's library (`kind`), under `name` for an emoji, a sticker sent to the chat too if asked. */
export function addToLibrary(
  file: File,
  size: { w: number; h: number },
  as: { kind: 'stickers'; send: boolean } | { kind: 'emoji'; name: string },
): Promise<string | null> {
  const pending: Pending = {
    file,
    url: '',
    w: size.w,
    h: size.h,
    preview: true,
    animated: false,
    error: '',
    key: 0,
    kind: as.kind,
    name: as.kind === 'emoji' ? as.name : '',
    send: as.kind === 'stickers' && as.send,
    failed: '',
  };
  return addPending(pending);
}
