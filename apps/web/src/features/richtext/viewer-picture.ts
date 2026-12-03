// A picture of a Texte riche document in the image viewer (openspec: add-richtext-app): a click on an image or a GIF
// of the reader opens it (its part `doc:n`, chat/viewer/model.ts pictureOf).
import type { DocMessageData, MessageView } from '@slopesque/shared';
import type { Picture } from '../chat/viewer/model';

/** The n-th media of a message's document (openspec: add-richtext-app): an image (its large version), a GIF (its
 *  provider's link); a sticker, or a picture gone, is none. */
export function docPicture(m: MessageView, n: number): Picture | null {
  const d = m.kind === 'doc' ? (m.data as Partial<DocMessageData> | null) : null;
  const a = d?.doc?.content.filter(b => b.type === 'media')[n]?.attrs;
  if (!a || a.kind === 'sticker') return null;
  if (a.gif) {
    const { url, w, h, original } = a.gif;
    return { src: url, large: url, size: { w, h }, provider: true, original, animated: true, frames: 0 };
  }
  const p = a.ref ? d?.pictures?.[a.ref] : null;
  if (!p) return null;
  const pic = { src: p.src, large: p.full ?? p.src, size: { w: p.w, h: p.h }, provider: false, original: null };
  return { ...pic, animated: p.animated, frames: p.animated ? 2 : 1 };
}
