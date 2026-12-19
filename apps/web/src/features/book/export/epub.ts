// The book as an EPUB (spec « EPUB à mise en page fixe »): the files `packages/book` writes, zipped as they come —
// `mimetype` first and stored, a page's picture (already compressed: stored; the endpapers' one, once) and its XHTML as
// soon as the page is rendered, the sounds, then the package, the navigation and the style. The caller renders the
// pages (the render pipeline); this asks for them one at a time, says how far it is and stops when asked to: nothing
// is kept.
import {
  EPUB_MIMETYPE,
  EPUB_PATHS,
  epubClosingFiles,
  epubModel,
  epubPageXhtml,
  type Book,
  type EpubImage,
  type EpubModel,
  type EpubPage,
  type EpubSide,
} from '@slopesque/book';
import { zipWriter } from '../../../lib/zip';
import { BlobParts } from './parts';

export const EPUB_TYPE = 'application/epub+zip';

/** A page's picture as rendered for the EPUB: its JPEG and its size. */
export interface EpubPicture {
  bytes: Uint8Array;
  image: EpubImage;
}

export interface EpubJob {
  book: Book;
  /** The words of each page, in the book's order (`drawingText`). */
  texts: readonly string[];
  side: EpubSide;
  now: Date;
  /** The page's picture rendered for its box (`page.box`) at the job's side: asked once a picture (the two
   *  endpapers share theirs). */
  picture(page: EpubPage): Promise<EpubPicture>;
  /** The MP3 of a sound of the book (its asset). */
  sound(assetId: string): Promise<Uint8Array>;
  /** Called after each page and each sound. */
  progress?(done: number, total: number): void;
  signal?: AbortSignal;
}

const encoder = new TextEncoder();
const JPEG = [0xff, 0xd8, 0xff];
const startsWith = (b: Uint8Array, magic: readonly number[]) => magic.every((x, i) => b[i] === x);

export class EpubError extends Error {}

/** The EPUB of the book, and its file's name (`<slug>.epub`). Rejects with the signal's reason when stopped. */
export async function makeEpub(job: EpubJob): Promise<{ blob: Blob; name: string }> {
  const model: EpubModel = epubModel(job);
  const total = model.pages.length + model.sounds.length;
  let done = 0;
  const step = () => {
    job.signal?.throwIfAborted();
    job.progress?.(++done, total);
  };
  job.signal?.throwIfAborted();
  const parts = new BlobParts();
  const zip = zipWriter(c => parts.push(c), { level: 9, mtime: job.now });
  zip.add(EPUB_PATHS.mimetype, encoder.encode(EPUB_MIMETYPE), true);
  const images: EpubImage[] = [];
  const written = new Map<string, EpubImage>();
  for (const page of model.pages) {
    let image = written.get(page.picture);
    if (!image) {
      const picture = await job.picture(page);
      job.signal?.throwIfAborted();
      if (!startsWith(picture.bytes, JPEG)) throw new EpubError(`${page.label} : l'image n'est pas un JPEG.`);
      zip.add(EPUB_PATHS.image(page), picture.bytes, true);
      written.set(page.picture, (image = picture.image));
    }
    zip.add(EPUB_PATHS.page(page), encoder.encode(epubPageXhtml(model, page, image)), false);
    images.push(image);
    step();
  }
  for (const s of model.sounds) {
    zip.add(EPUB_PATHS.sound(s), await job.sound(s.assetId), true);
    step();
  }
  for (const f of epubClosingFiles(model, images)) zip.add(f.path, encoder.encode(f.text), false);
  zip.end();
  return { blob: parts.blob(EPUB_TYPE), name: `${job.book.slug}.epub` };
}
