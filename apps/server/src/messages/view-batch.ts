// The views of a page of messages, looked up in batches (one query per kind of lookup, never one per message): their
// reactions, the messages their replies quote (of the same room only), their pictures, and the pictures of the Texte
// riche documents among them (openspec: add-richtext-app, design decision 5): an image of the chat while it lives (a
// week after its message, as a chat image) and while its row exists, a sticker while it is in the room's library — else
// null (« Image plus disponible », « Sticker plus disponible »).
import { and, eq, inArray } from 'drizzle-orm';
import { docMedia, RETENTION, type DocPicture, type MessageView } from '@slopesque/shared';
import type { Db } from '../db/db.module.js';
import { media, messages, reactions, stickers } from '../db/schema.js';
import type { MediaService } from '../media/media.service.js';
import { docOf, messageView, quote, type Row } from './message-views.js';

/** A stored picture as a document shows it (`full`: with its large version, an image's; a sticker has none). */
export const pictureOf = (shown: ReturnType<MediaService['shown']>, full: boolean): DocPicture => ({
  src: shown.src,
  full: full ? shown.full : null,
  w: shown.w,
  h: shown.h,
  animated: shown.animated,
});

/** Each document's pictures, by its message's id. */
async function docPictures(db: Db, pics: MediaService, list: Row[]) {
  const docs = list.flatMap(m => {
    const d = docOf(m);
    return d ? [{ m, media: docMedia(d) }] : [];
  });
  const refs = (kind: 'image' | 'sticker') => [
    ...new Set(docs.flatMap(d => d.media.filter(x => x.kind === kind && x.ref).map(x => x.ref!))),
  ];
  const images = refs('image'),
    stickerIds = refs('sticker');
  const imageRows = new Map(
    (images.length ? await db.select().from(media).where(inArray(media.id, images)) : []).map(r => [r.id, r]),
  );
  const stickerRows = new Map(
    (stickerIds.length
      ? await db
          .select({ s: stickers, m: media })
          .from(stickers)
          .innerJoin(media, eq(media.id, stickers.mediaId))
          .where(inArray(stickers.id, stickerIds))
      : []
    ).map(r => [r.s.id, r]),
  );
  const out = new Map<number, Record<string, DocPicture | null>>();
  for (const { m, media: list } of docs) {
    const fresh = Date.now() - m.createdAt.getTime() <= RETENTION.chatImages;
    const pictures: Record<string, DocPicture | null> = {};
    for (const x of list) {
      if (!x.ref) continue;
      if (x.kind === 'image') {
        const row = imageRows.get(x.ref);
        const alive = row && row.usage === 'chat' && (!row.expiresAt || row.expiresAt.getTime() > Date.now());
        pictures[x.ref] = alive && fresh ? pictureOf(pics.shown(row!), true) : null;
      } else {
        const st = stickerRows.get(x.ref);
        pictures[x.ref] = st && st.s.roomId === m.roomId ? pictureOf(pics.shown(st.m), false) : null;
      }
    }
    out.set(m.id, pictures);
  }
  return out;
}

/** The messages as `me` sees them (his own answer to a chat poll); null: a view sent to everyone, never a poll's. */
export async function viewsOf(db: Db, pics: MediaService, list: Row[], me: string | null): Promise<MessageView[]> {
  if (!list.length) return [];
  const ids = list.map(m => m.id);
  const reacts = await db.select().from(reactions).where(inArray(reactions.messageId, ids)).orderBy(reactions.at);
  const replyIds = [...new Set(list.map(m => m.replyTo).filter((x): x is number => x !== null))];
  // never a message of another room
  const quoted = replyIds.length
    ? await db
        .select()
        .from(messages)
        .where(and(inArray(messages.id, replyIds), eq(messages.roomId, list[0]!.roomId)))
    : [];
  const byId = new Map(quoted.map(q => [q.id, q]));
  const mediaIds = [...new Set(list.map(m => m.mediaId).filter((x): x is string => !!x))];
  const stored = new Map(
    (mediaIds.length ? await db.select().from(media).where(inArray(media.id, mediaIds)) : []).map(x => [x.id, x]),
  );
  const docs = await docPictures(db, pics, list);
  return list.map(m => {
    const r: Record<string, string[]> = {};
    for (const x of reacts) if (x.messageId === m.id) (r[x.emoji] ??= []).push(x.accountId);
    const pic = m.mediaId ? stored.get(m.mediaId) : undefined,
      reply = m.replyTo === null ? null : quote(m.replyTo, byId.get(m.replyTo));
    return messageView(m, r, reply, pic && pics.shown(pic), me, docs.get(m.id));
  });
}
