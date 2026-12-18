// A published book's link preview picture (F-136, T-187): 1200 × 630 JPEG, made by the server from the cover's
// texture, whole on the book's background (a solid background's colour, else a night blue, as the starry and snowy
// backgrounds are dark). Read by link previews: served cross-origin, cached a day.
import sharp from 'sharp';
import type { Presentation } from '@slopesque/book';
import { NIGHT } from './book-site.js';

const OG_SIZE = { w: 1200, h: 630 } as const;

export const ogBackground = (p: Presentation) => (p.background.kind === 'solid' ? p.background.color : NIGHT);

export function ogImage(cover: Buffer, background: string): Promise<Buffer> {
  return sharp(cover)
    .resize(OG_SIZE.w, OG_SIZE.h, { fit: 'contain', background })
    .flatten({ background })
    .jpeg({ quality: 85, mozjpeg: true })
    .toBuffer();
}
