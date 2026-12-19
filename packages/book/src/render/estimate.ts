// What each output of a book weighs, before it is made (spec F-137, F-143, T-173, F-145e): the pictures counted from
// their render targets (their size in pixels, a weight per pixel for their encoding), the sounds by their own weight,
// the reader's code once. An estimate — a page of flat colours weighs less, a photograph more —, shown in the outputs'
// list, the warning of the single file past 30 MB and the publication's limit before anything is sent.
import { spineSizePx } from '../cover/documents.js';
import { hasSpine, isCover, isSoft, placeOf } from '../geometry.js';
import type { Book } from '../schema/book.js';
import { endpaperRenderSpec, pageRenderSpec, wholeRenderSpec, type RenderSpec, type RenderTarget } from './targets.js';

/** The weight of a pixel for each target's encoding, in bytes (illustrated pages: WebP 0.90, JPEG 0.90, JPEG 0.95). */
export const BYTES_PER_PIXEL: Record<RenderTarget, number> = {
  screen: 0.07,
  'screen-hd': 0.06,
  'screen-low': 0.15,
  thumb: 0.2,
  epub: 0.14,
  'epub-large': 0.12,
  'pdf-screen': 0.14,
  print: 0.22,
};

/** A `data:` address in the single file: base64 makes four characters of three bytes. */
export const BASE64_GROWTH = 4 / 3;

/** The single file is heavy past this (« 42 Mo : lourd à envoyer par courriel. », F-143). */
export const HEAVY_FILE_BYTES = 30 * 1024 * 1024;

/** The picture's size a spec gives (its box at `maxSide` on its long side, never larger than 1:1). */
export function pictureSize(spec: Pick<RenderSpec, 'box' | 'maxSide'>): { w: number; h: number } {
  const { w, h } = spec.box;
  const k = spec.maxSide === null ? 1 : Math.min(1, spec.maxSide / Math.max(w, h));
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
}

const weight = (spec: RenderSpec) => {
  const s = pictureSize(spec);
  return Math.round(s.w * s.h * BYTES_PER_PIXEL[spec.target]);
};

type Shape = Pick<Book, 'pages' | 'format' | 'binding' | 'cover' | 'sound' | 'presentation'>;

/** The pages of the book for `target`, `which` of them (every page, the interior ones, the covers). */
function pagesWeight(book: Shape, target: RenderTarget, which: 'all' | 'interior' | 'covers' = 'all'): number {
  const roles = book.pages.map(p => p.role);
  let bytes = 0;
  roles.forEach((role, i) => {
    const cover = isCover(role);
    if ((which === 'interior' && cover) || (which === 'covers' && !cover)) return;
    bytes += weight(pageRenderSpec(book.format, book, placeOf(roles, i), target));
  });
  return bytes;
}

/** The book's sounds, each file once. */
export function soundsWeight(book: Pick<Book, 'sound'>): number {
  const seen = new Map<string, number>();
  for (const s of book.sound.sounds) seen.set(s.assetId, s.bytes);
  return [...seen.values()].reduce((a, b) => a + b, 0);
}

/** The spine's picture for `target` (none: a stapled book has no spine). */
const spineWeight = (book: Shape, target: RenderTarget) =>
  hasSpine(book) ? weight(wholeRenderSpec(spineSizePx(book), target)) : 0;

/** What the printer's cover holds besides the covers: its spine (hard or perfect bound), a soft cover's inner faces
 *  (the endpaper's picture on each). */
const coverInsideWeight = (book: Shape) =>
  (isSoft(book) ? 2 * weight(endpaperRenderSpec(book, 'print')) : 0) + spineWeight(book, 'print');

/** The 3D book's textures: each page, the spine (none: a stapled book) and the endpapers, in full and small. */
export function texturesWeight(book: Shape, quality = book.presentation.textureQuality): number {
  const full: RenderTarget = quality === 'hd' ? 'screen-hd' : 'screen';
  return (
    pagesWeight(book, full) +
    pagesWeight(book, 'screen-low') +
    spineWeight(book, full) +
    spineWeight(book, 'screen-low') +
    weight(endpaperRenderSpec(book, full)) +
    weight(endpaperRenderSpec(book, 'screen-low'))
  );
}

export interface OutputWeights {
  /** The files sent to the server (textures and sounds; the server has its reader). */
  publish: number;
  /** The single file: everything in base64, and the reader. */
  html: number;
  /** The site archive: the files as they are, and the reader. */
  site: number;
  /** The EPUB: its pages, its endpapers' one picture, its sounds. */
  epub: number;
  pdfScreen: number;
  /** The printer's interior pages. */
  pdfPrint: number;
  /** The printer's cover: the two covers' print pictures, and a hard cover's spine or a soft cover's two inner faces. */
  pdfCover: number;
}

/** What each output of the book weighs (`readerBytes`: the reader's code and style sheet; `quality`: the textures'
 *  definition, the book's by default). */
export function outputWeights(book: Shape, o: { readerBytes: number; quality?: 'standard' | 'hd' }): OutputWeights {
  const textures = texturesWeight(book, o.quality),
    sounds = soundsWeight(book);
  const files = textures + sounds;
  return {
    publish: files,
    html: Math.round(files * BASE64_GROWTH) + o.readerBytes,
    site: files + o.readerBytes,
    epub: pagesWeight(book, 'epub') + weight(endpaperRenderSpec(book, 'epub')) + sounds,
    pdfScreen: pagesWeight(book, 'pdf-screen'),
    pdfPrint: pagesWeight(book, 'print', 'interior'),
    pdfCover: pagesWeight(book, 'print', 'covers') + coverInsideWeight(book),
  };
}
