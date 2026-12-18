// A page's rich texts (openspec add-book-app, book-app « Mode texte riche », « Texte d'un livre »; design.md § 5; spec
// F-071, F-071b, F-071e, F-076, F-077, T-157, T-158c): the Dessin's rich text plug-in filled by the book — the box
// written in is the Texte riche's `DocBox` (its bar in the editor's tool column, on the editor's glass and in its tone,
// the book's look, its fonts and palette, its pictures kept on the device as the book's files), its history the page's
// Annuler / Rétablir while it is open, what its fitting says under it (the editor's `FitNote`: « Accepter la taille
// réduite » makes the fitted size the text's own; a text too small for a young reader said still); a layer at rest is
// drawn by its picture, made by the raster's queue at the box's size, the fitting measured there; the picture's key
// says when it is to be made again (rich-key.ts).
import { asRichDoc, PX_PER_PT, richKeyContext, richPictureKey, richTextOf, type Book } from '@slopesque/book';
import { hostFontKey, type Asset, type BlobId, type RichLayer, type RunStyle } from '@slopesque/draw';
import { bookDocBlobs, bookDocFonts, emptyBookDoc, minTextSize, type DocPicture } from '@slopesque/shared';
import { createContext, use, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { blobId } from '../../../lib/blob-id';
import { FitNote, type HostHistory, type RichBoxProps, type RichPlugin } from '../../draw/editor';
import { loadFonts } from '../../../fonts';
import type { BookDraft, BoxLook } from '../../richtext';
import { BOOK_PARTS, DocBox, type DocBoxHandle, type DocProfile, type EditorRoom } from '../../richtext/editor';
import { rasterQueue, type FontSource } from '../raster';

/** A point in the page's pixels (300 dpi): the page's profile's (`text.pxPerPt`). */
export const PT_PX = PX_PER_PT;

const PROFILE: DocProfile<'book'> = { dialect: 'book', parts: BOOK_PARTS, upload: null, mentions: { specials: false } };

/** A picture kept by the book (compressed, its file stored): its id, bytes, asset and an address to show it. */
export interface KeptFile {
  id: BlobId;
  blob: Blob;
  asset: Asset;
  url: string;
}

/** What the page's texts need of their host. */
export interface PageText {
  book: Book;
  look: BoxLook;
  /** The book's own families and its palette, offered in the bar. */
  hostFonts: readonly string[];
  palette: readonly string[];
  fonts: readonly FontSource[];
  /** A picture of the text, as the page has it (null: gone). */
  picture(ref: string): DocPicture | null;
  /** A picture put in the text: kept as a file of the book. */
  keep(file: Blob): Promise<KeptFile>;
  /** The box's history given to the page's Annuler / Rétablir (null: the box is closed). */
  history(h: HostHistory | null): void;
  say(message: string): void;
}

/** What the fitting says while the text is written: its scale when it is reduced, and below the book's minimum, the
 *  alert (said still once the reduced size is accepted); nothing when it holds at a size large enough. */
export function fitNote(scale: number, minPt: number, floorPt: number): { scale: number; alert: string | null } | null {
  const reduced = scale < 1 - 1e-3;
  const pt = String(Math.round(minPt * 10) / 10).replace('.', ',');
  const alert = minPt < floorPt - 1e-6 ? `Texte trop petit pour un jeune lecteur (${pt} pt).` : null;
  return reduced || alert ? { scale: reduced ? scale : 1, alert } : null;
}

const PageTextContext = createContext<PageText | null>(null);
export const PageTextProvider = PageTextContext.Provider;

/** What the page gives its texts and its pickers (inside its PageTextProvider). */
function usePageText(): PageText {
  const env = use(PageTextContext);
  if (!env) throw new Error('outside a page');
  return env;
}

/** The box written in: the Texte riche's, at the layer's size. */
function BookTextBox({ layer, zoom, toolbar, note: noteSlot, onChange }: RichBoxProps) {
  const env = usePageText();
  const handle = useRef<DocBoxHandle<BookDraft>>(null);
  const kept = useRef(new Map<string, KeptFile>());
  const [valign, setValign] = useState(layer.valign);
  const [fitted, setFitted] = useState(() => ({ scale: layer.fit.on ? layer.fit.scale : 1, minPt: Infinity }));
  const [store] = useState(() => {
    const doc = richTextOf(layer) ?? emptyBookDoc();
    let now: BookDraft = { doc, pictures: Object.fromEntries(bookDocBlobs(doc).map(r => [r, env.picture(r)])) };
    return { get: () => now, set: (d: BookDraft) => void (now = d) };
  });
  const { history, keep, say } = env;
  useEffect(() => {
    history({
      undo: () => handle.current?.undo(),
      redo: () => handle.current?.redo(),
      can: () => handle.current?.can() ?? { undo: false, redo: false },
    });
    return () => history(null);
  }, [history]);
  const room = useMemo<EditorRoom>(
    () => ({
      emoji: [],
      stickers: [],
      online: true,
      mentions: () => [],
      upload: async (_usage, file) => {
        const k = await keep(file);
        kept.current.set(k.id, k);
        return { ok: true, value: { id: k.id, url: k.url, w: k.asset.w, h: k.asset.h } };
      },
      fail: say,
    }),
    [keep, say],
  );
  const changed = (d: BookDraft) => {
    const files = bookDocBlobs(d.doc).flatMap(r => {
      const k = kept.current.get(r);
      return k ? [k] : [];
    });
    onChange(
      { doc: asRichDoc(d.doc), assets: Object.fromEntries(files.map(k => [k.id, k.asset])) },
      new Map(files.map(k => [k.id, k.blob])),
    );
  };
  const note = fitNote(fitted.scale, fitted.minPt, env.book.defaults.minFontSizePt);
  return (
    <>
      <DocBox
        className="mph-text-box"
        profile={PROFILE}
        draft={store}
        room={room}
        tools={toolbar}
        tone="glass"
        look={env.look}
        box={{ w: layer.w, h: layer.h, valign }}
        onValign={v => {
          setValign(v);
          onChange({ valign: v });
        }}
        fit={layer.fit.on}
        {...(layer.fit.on && {
          onFit: (scale: number) => {
            setFitted({ scale, minPt: (minTextSize(store.get().doc, env.look.size) ?? env.look.size) * scale });
            onChange({ fit: { on: true, scale } });
          },
        })}
        label="Texte de la page"
        hostFonts={env.hostFonts}
        palette={env.palette}
        zoom={zoom}
        onChange={changed}
        handle={handle}
      />
      {note &&
        noteSlot &&
        createPortal(
          <FitNote scale={note.scale} alert={note.alert} onApply={() => handle.current?.keepFitted()} />,
          noteSlot,
        )}
    </>
  );
}

/** The size of a picture's file. */
async function sizeOf(blob: Blob): Promise<{ w: number; h: number }> {
  const bitmap = await createImageBitmap(blob);
  const size = { w: bitmap.width, h: bitmap.height };
  bitmap.close();
  return size;
}

/** The picture of a rich layer at rest, made by the raster's queue. */
async function pictureOf(env: PageText, layer: RichLayer, blobs: ReadonlyMap<BlobId, Blob>) {
  const doc = richTextOf(layer) ?? emptyBookDoc();
  const urls: string[] = [];
  const pictures: Record<string, DocPicture | null> = {};
  for (const ref of bookDocBlobs(doc)) {
    const blob = blobs.get(ref);
    if (!blob) {
      pictures[ref] = null;
      continue;
    }
    const url = URL.createObjectURL(blob);
    urls.push(url);
    pictures[ref] = { src: url, full: null, ...(await sizeOf(blob)), animated: false };
  }
  try {
    const keys = [env.look.font, ...bookDocFonts(doc)].flatMap(f => (f.kind === 'builtin' ? [f.key] : []));
    const { blob, scale } = await rasterQueue.run({
      doc,
      pictures,
      look: env.look,
      box: { w: layer.w, h: layer.h, valign: layer.valign },
      fit: layer.fit.on,
      fonts: env.fonts,
      ready: async () => void (await loadFonts(keys)),
    });
    const asset: Asset = { mime: blob.type, w: Math.round(layer.w), h: Math.round(layer.h), bytes: blob.size };
    return { id: await blobId(blob), blob, asset, scale };
  } finally {
    for (const url of urls) URL.revokeObjectURL(url);
  }
}

/** The room between two paragraphs of a book's text, in font sizes (book-text.css `.rt-book .rt-p`). */
const PARAGRAPH_GAP = 0.6;

/** The plug-in for this page (its name in the trail, the book's look and key, the height of its lines). */
export function pageRich(env: PageText, pageName: string): RichPlugin {
  const ctx = richKeyContext(env.book);
  const base: RunStyle = {
    font: env.look.font.kind === 'builtin' ? env.look.font.key : hostFontKey(env.look.font.family),
    size: env.look.size,
    colour: env.look.color,
    bold: false,
    italic: false,
  };
  return {
    Box: BookTextBox,
    pageName,
    picture: (layer, blobs) => pictureOf(env, layer, blobs),
    key: layer => richPictureKey(layer, ctx),
    base,
    room: lines => lines * env.look.leading + (lines - 1) * PARAGRAPH_GAP,
  };
}
