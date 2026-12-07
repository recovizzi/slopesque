// What the chat's pictures show in the image viewer, without React or DOM: which picture a message shows.
import type { MessageView } from '@slopesque/shared';
import { docDataOf } from '../../../lib/message-data';
import { docMediaPicture } from '../../richtext/viewer-picture';
import type { Picture } from '../../viewer/model';

/** What the viewer shows of a message: its picture — its own, its link preview's, or the n-th media of its Texte
 *  riche document (`doc:n`). */
export type ViewerPart = 'media' | 'preview' | `doc:${number}`;

/** The picture of a message the viewer shows: its address in the chat and its large one (`MediaView.full`; the chat's
 *  own without one), its size if known, whether it is a provider's GIF (`original`: its standard GIF, for the
 *  download), whether it is animated and its pictures (the server says so: `MediaView.animated`, `frames`; a preview's
 *  picture: still). Null when there is none (any more): no message, a picture taken off or gone, a sticker, a preview
 *  without image. */
/** The n-th media of a message's document (none: not a document's message). */
export function docPicture(m: MessageView, n: number): Picture | null {
  const d = docDataOf(m);
  return d ? docMediaPicture(d.doc, d.pictures, n) : null;
}

export function pictureOf(m: MessageView | undefined, part: ViewerPart): Picture | null {
  if (!m) return null;
  if (part.startsWith('doc:')) return docPicture(m, Number(part.slice(4)));
  if (part === 'preview') {
    const img = m.preview?.kind === 'card' ? m.preview.image : null;
    const still = { size: null, provider: false, original: null, animated: false, frames: 1 };
    return img ? { src: img, large: img, ...still } : null;
  }
  const md = m.media;
  if (!md || md.removed || !md.src || md.kind === 'sticker') return null;
  return {
    src: md.src,
    large: md.full ?? md.src,
    size: { w: md.w, h: md.h },
    provider: md.kind === 'gif',
    original: md.gif?.original ?? null,
    animated: md.animated,
    frames: md.frames,
  };
}
