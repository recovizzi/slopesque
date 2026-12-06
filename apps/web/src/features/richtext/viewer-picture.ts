// A picture of a Texte riche document in the image viewer (openspec: add-richtext-app; add-proposals-app): a click on
// an image or a GIF of the reader opens it, by its rank among the document's media (a table's cells included, as the
// reader counts them: DocView). A chat message's document is the part `doc:n` (chat/viewer/model.ts pictureOf); a
// proposition's, its source's key (proposals/picture.tsx).
import { docMedia, type DocMessageData, type DocPicture, type MessageView, type RichDoc } from '@slopesque/shared';
import type { Picture } from '../chat/viewer/model';

/** The n-th media of a document: an image (its large version), a GIF (its provider's link); a sticker, or a picture
 *  gone, is none. */
export function docMediaPicture(
  doc: RichDoc,
  pictures: Readonly<Record<string, DocPicture | null>>,
  n: number,
): Picture | null {
  const a = docMedia(doc)[n];
  if (!a || a.kind === 'sticker') return null;
  if (a.gif) {
    const { url, w, h, original } = a.gif;
    return { src: url, large: url, size: { w, h }, provider: true, original, animated: true, frames: 0 };
  }
  const p = a.ref ? pictures[a.ref] : null;
  if (!p) return null;
  const pic = { src: p.src, large: p.full ?? p.src, size: { w: p.w, h: p.h }, provider: false, original: null };
  return { ...pic, animated: p.animated, frames: p.animated ? 2 : 1 };
}

/** The n-th media of a message's document (none: not a document's message). */
export function docPicture(m: MessageView, n: number): Picture | null {
  const d = m.kind === 'doc' ? (m.data as Partial<DocMessageData> | null) : null;
  return d?.doc ? docMediaPicture(d.doc, d.pictures ?? {}, n) : null;
}
