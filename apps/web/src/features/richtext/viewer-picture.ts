// A picture of a Texte riche document in the image viewer (openspec: add-richtext-app; add-proposals-app): a click on
// an image or a GIF of the reader opens it, by its rank among the document's media (a table's cells included, as the
// reader counts them: DocView). A chat message's document is the part `doc:n` (chat/pictures/model.ts pictureOf); a
// proposition's, its source's key (proposals/picture.tsx).
import { docMedia, type DocPicture, type RichDoc } from '@slopesque/shared';
import type { Picture } from '../viewer/model';
import { mediaPicture } from './model';

/** The n-th media of a document: an image (its large version), a GIF (its provider's link); a sticker, or a picture
 *  gone, is none. */
export function docMediaPicture(
  doc: RichDoc,
  pictures: Readonly<Record<string, DocPicture | null>>,
  n: number,
): Picture | null {
  const a = docMedia(doc)[n];
  const m = a && a.kind !== 'sticker' ? mediaPicture(a, pictures) : null;
  if (!m) return null;
  const { src, large, w, h, provider, original, animated } = m;
  return { src, large, size: { w, h }, provider, original, animated, frames: provider ? 0 : animated ? 2 : 1 };
}
