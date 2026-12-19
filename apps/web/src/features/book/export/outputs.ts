// The downloads of an open book, as « Terminer » asks for them (spec F-137, F-140…F-144, F-180…F-185): each made from
// the book's render pipeline and its stored sounds, with its progress and its stop, and named by the book's slug. The
// single file and the site archive share the book's files (build.ts); the EPUB takes its own pictures (JPEG, 1600 or
// 2048 px: its pages and its endpaper). The PDF outputs are in pdf-outputs.ts.
import {
  drawingText,
  epubTarget,
  isSoft,
  jpegInfo,
  pageLabel,
  type Book,
  type EpubPage,
  type EpubSide,
} from '@slopesque/book';
import type { PdfSource } from '@slopesque/book/pdf';
import { ENDPAPER, PRIORITY, SPINE, type BookRenders } from '../render';
import { buildBook, BuildError, type BuiltBook } from './build';
import { makeEpub, type EpubPicture } from './epub';
import { dataUri, singleHtml, siteArchive } from './html';
import { readerFiles, type ReaderFiles } from './reader-files';

/** What every output reads of the open book. */
export interface OutputContext {
  renders: BookRenders;
  /** A sound's MP3 (its asset); null when it is missing. */
  sound(assetId: string): Promise<Blob | null>;
  extensionVersion: string;
  now: Date;
  /** After each page (or sound) made. */
  progress?(done: number, total: number): void;
  signal?: AbortSignal;
}

/** A file made: its bytes and its name. */
export interface MadeFile {
  blob: Blob;
  name: string;
}

/** What the render pipeline calls a picture of the book (a page, the spine, the endpaper: a PDF's or an EPUB's), and
 *  how it is said when it does not render. */
export function pictureSource(book: Book, source: PdfSource): { what: string; said: string } {
  if (source.kind === 'spine') return { what: SPINE, said: 'La tranche' };
  if (source.kind === 'endpaper')
    return { what: ENDPAPER, said: isSoft(book) ? 'L’intérieur de la couverture' : 'La garde' };
  const ref = book.pages[source.index];
  return { what: ref?.id ?? '', said: `La page ${pageLabel(book.pages, source.index)}` };
}

/** The book's files, with the reader they are built for. */
export async function bookFiles(ctx: OutputContext, quality?: 'standard' | 'hd'): Promise<BuiltBook> {
  return (await builtWithReader(ctx, quality)).built;
}

async function builtWithReader(
  ctx: OutputContext,
  quality?: 'standard' | 'hd',
): Promise<{ built: BuiltBook; reader: ReaderFiles }> {
  const reader = await readerFiles();
  const built = await buildBook({
    renders: ctx.renders,
    sound: ctx.sound,
    readerHash: reader.hash,
    extensionVersion: ctx.extensionVersion,
    now: ctx.now,
    ...(quality && { quality }),
    ...(ctx.progress && { progress: ctx.progress }),
    ...(ctx.signal && { signal: ctx.signal }),
  });
  return { built, reader };
}

/** The cover's picture as the page's icon (a `data:` address of its thumbnail), or none. */
async function coverIcon(renders: BookRenders): Promise<string | null> {
  const cover = renders.book.pages[0];
  const blob = cover ? await renders.picture(cover.id, 'thumb', PRIORITY.near).catch(() => null) : null;
  return blob ? dataUri(blob, blob.type || 'image/webp') : null;
}

/** « Télécharger le livre (HTML) »: the single file; or, `site`, the site archive. */
export async function makeHtml(
  ctx: OutputContext,
  o: { site: boolean; quality: 'standard' | 'hd' },
): Promise<MadeFile> {
  const { built, reader } = await builtWithReader(ctx, o.quality);
  if (o.site) return siteArchive(built, reader, ctx.signal);
  return singleHtml(built, reader, await coverIcon(ctx.renders), ctx.signal);
}

/** The words of each page, in the book's order (the EPUB's hidden text). */
async function pageWords(renders: BookRenders): Promise<string[]> {
  const out: string[] = [];
  for (const ref of renders.book.pages) {
    const page = await renders.page(ref.id);
    out.push(page ? drawingText(page.draw, page.mainText) : '');
  }
  return out;
}

/** An EPUB page's picture — a page's, the endpaper's — : its JPEG at the EPUB's size, and its size read from the
 *  file. */
async function epubPicture(renders: BookRenders, page: EpubPage, side: EpubSide): Promise<EpubPicture> {
  const { what, said } = pictureSource(renders.book, page.source);
  const blob = await renders.picture(what, epubTarget(side));
  if (!blob) throw new BuildError(`${said} ne se rend pas.`);
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const info = jpegInfo(bytes);
  if (!info) throw new BuildError(`${page.label} : l'image n'est pas un JPEG.`);
  return { bytes, image: { w: info.width, h: info.height } };
}

/** « Livre numérique (EPUB) »: `<slug>.epub`, its pictures 1600 or 2048 px on their long side. */
export async function makeEpubFile(ctx: OutputContext, side: EpubSide): Promise<MadeFile> {
  const { renders } = ctx;
  return makeEpub({
    book: renders.book,
    texts: await pageWords(renders),
    side,
    now: ctx.now,
    picture: page => epubPicture(renders, page, side),
    sound: async assetId => {
      const blob = await ctx.sound(assetId);
      if (!blob) throw new BuildError('Un son du livre manque.');
      return new Uint8Array(await blob.arrayBuffer());
    },
    ...(ctx.progress && { progress: ctx.progress }),
    ...(ctx.signal && { signal: ctx.signal }),
  });
}
