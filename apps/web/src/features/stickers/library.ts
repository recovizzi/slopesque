// Keeping a picture in the room's library (openspec add-stickers-app): uploaded for its usage, then added. The one pipe
// of the chat's field, the review list and Dessin's outputs; each returns the server's answer (the item added, or the
// error to say).
import { request } from '../../app/net';
import { upload } from '../../app/upload';

/** A picture kept as a sticker of the room's library (sent to the chat too when `send`): uploaded, then added. */
export async function addSticker(file: File, send: boolean) {
  const up = await upload('sticker', file);
  return up.ok ? request('sticker:add', { mediaId: up.value.id, send }) : up;
}

/** A picture kept as an emoji of the room, under `name` (free in the room): uploaded, then added. */
export async function addEmoji(file: File, name: string) {
  const up = await upload('emoji', file);
  return up.ok ? request('emoji:add', { name, mediaId: up.value.id }) : up;
}
