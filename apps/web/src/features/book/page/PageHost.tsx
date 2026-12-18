// The editors' host (openspec add-book-app, book-app « L'éditeur de page est le Dessin au profil livre », « Mode texte
// riche »; design.md § 3; spec F-050, F-080…F-089, F-071b): a page of the book edited by the Dessin's editor itself,
// mounted with the book page's profile (no « Toile et format », 10 layers, the page's exact size, 1 mm nudges), the
// page's marks (trim, bleed, safety zone, binding side; a cover's board, folds and hinge), the book's fonts, the
// « Livre » section of a layer's « ⋯ », the rich text's plug-in (text.tsx), the pickers of « Insérer » (the room's
// sticker or emoji, the Dessin's own: pickers' ROOM_PICTURES) and, while a text is written, its history in the page's Annuler / Rétablir. No « Fermer »: the
// studio's bar closes. The tone of its interface is the device's (the Dessin's own: its theme button writes it); the
// Texte riche's bar, opened in it, wears the same glass, so both always show one theme. One editor at a time: its
// owner gives it a `key` per page. Imports no storage, preview, export or publication: its owner gives it what it
// reads and keeps.
import {
  BOOK_PAGE_PROFILE,
  bookTextLook,
  pageMarks,
  type Book,
  type MarkLine,
  type Page,
  type PageMarkSet,
} from '@slopesque/book';
import { coverBox, setPin, type BlobId, type DrawDocument, type Id, type Snapshot } from '@slopesque/draw';
import { useEffect, useMemo, useState, type ReactNode, type RefObject } from 'react';
import { useDeviceGlass } from '../../../app/glass';
import { MenuItem, MenuSection } from '../../../design';
import {
  DrawEditor,
  type DrawBlobs,
  type DrawEditorHandle,
  type EditorMessage,
  type EngineKit,
  type HostHistory,
  type HostMarks,
} from '../../draw/editor';
import { ROOM_PICTURES } from '../../pickers';
import { fontSources, useBookFaces, type BookFace } from './fonts';
import { pageRich, PageTextProvider, PT_PX, type KeptFile, type PageText } from './text';

/** How the editor draws each of the print's lines: the trim plain, the safe area dashed in the accent, a fold or a hinge
 *  dashed. */
const LINE_STYLE: Record<MarkLine['kind'], HostMarks['lines'][number]['style']> = {
  trim: 'solid',
  safe: 'accent',
  fold: 'dashed',
  hinge: 'dashed',
};

/** The page's marks as the editor takes them: its lines styled, its zones as plain rectangles; snapped to. */
const hostMarksOf = (m: PageMarkSet, shown: boolean): HostMarks => ({
  lines: m.lines.map(l => ({ axis: l.axis, at: l.at, style: LINE_STYLE[l.kind] })),
  zones: m.zones.map(z => ({ rect: z.rect })),
  shown,
  snap: true,
});

export interface PageHostProps {
  book: Book;
  /** The page's place in the book (its marks: its side, a cover's board). */
  index: number;
  page: Page;
  blobs: ReadonlyMap<BlobId, Blob>;
  past: readonly Snapshot[];
  kit: EngineKit;
  handle: RefObject<DrawEditorHandle | null>;
  marksShown: boolean;
  /** The book's own fonts' faces (their files' addresses). */
  faces: readonly BookFace[];
  /** The colours offered in the text's bar. */
  palette: readonly string[];
  /** The page's name and its menu, top left: the editor's title menu (kept in a narrow panel). */
  title: ReactNode;
  /** Open straight into the page's main text (a « Page texte » just added); said once done. */
  writeOnOpen: boolean;
  onWriting(): void;
  onChange(doc: DrawDocument, blobs: DrawBlobs, past: readonly Snapshot[]): void;
  onSelection(ids: readonly Id[]): void;
  /** These layers made important for the print, or not. */
  onImportant(ids: readonly Id[], on: boolean): void;
  onSaveShortcut(): void;
  /** A picture put in a text: kept as a file of the book. */
  keep(file: Blob): Promise<KeptFile>;
  /** What the editor or a text has to say (a toast). */
  say(message: string): void;
}

/** The addresses of blobs, one a blob, let go together. */
class BlobUrls {
  private readonly made = new Map<Blob, string>();
  of(blob: Blob): string {
    let url = this.made.get(blob);
    if (!url) this.made.set(blob, (url = URL.createObjectURL(blob)));
    return url;
  }
  release() {
    for (const url of this.made.values()) URL.revokeObjectURL(url);
    this.made.clear();
  }
}

/** The « Livre » section of a layer's « ⋯ ». */
function BookItems({
  ids,
  page,
  handle,
  onImportant,
}: { ids: readonly Id[] } & Pick<PageHostProps, 'page' | 'handle' | 'onImportant'>) {
  const important = ids.length > 0 && ids.every(id => page.important.includes(id));
  const one = ids.length === 1 ? ids[0] : null;
  const surface = { x: 0, y: 0, w: page.draw.canvas.width, h: page.draw.canvas.height };
  return (
    <MenuSection title="Livre">
      <MenuItem icon="printer" checked={important} onClick={() => onImportant(ids, !important)}>
        Important pour l’impression
      </MenuItem>
      <MenuItem
        icon="layerDown"
        disabled={!one}
        tip={one ? undefined : 'Un seul calque à la fois.'}
        onClick={() => one && handle.current?.apply(d => setPin(d, one, 'bottom'))}
      >
        Mettre en fond
      </MenuItem>
      <MenuItem
        icon="fit"
        disabled={!one}
        tip={one ? undefined : 'Un seul calque à la fois.'}
        onClick={() => one && handle.current?.apply(d => coverBox(d, one, surface))}
      >
        Remplir la page
      </MenuItem>
    </MenuSection>
  );
}

export function PageHost(p: PageHostProps) {
  const { book, page, handle, say, keep } = p;
  useBookFaces(p.faces);
  const tone = useDeviceGlass();
  const [history, setHistory] = useState<HostHistory | null>(null);
  // the addresses of the texts' pictures, made once a picture, let go with the page
  const [urls] = useState(() => new BlobUrls());
  useEffect(() => () => urls.release(), [urls]);
  const { blobs, palette, faces } = p;
  const assets = page.draw.assets;
  const env = useMemo<PageText>(
    () => ({
      book,
      look: { ...bookTextLook(book), ptPx: PT_PX },
      hostFonts: book.customFonts.map(f => f.family),
      palette,
      fonts: fontSources(faces),
      picture: ref => {
        const blob = blobs.get(ref);
        const a = assets[ref];
        if (!blob || !a) return null;
        return { src: urls.of(blob), full: null, w: a.w, h: a.h, animated: false };
      },
      keep,
      history: setHistory,
      say,
    }),
    [book, keep, say, faces, palette, blobs, assets, urls],
  );
  const rich = useMemo(() => pageRich(env, page.name), [env, page.name]);
  const marks = useMemo(() => hostMarksOf(pageMarks(book, p.index), p.marksShown), [book, p.index, p.marksShown]);
  const fonts = useMemo(() => book.customFonts.map(f => ({ family: f.family })), [book.customFonts]);

  const { writeOnOpen, onWriting } = p;
  const main = page.mainText;
  useEffect(() => {
    if (!writeOnOpen || !main) return;
    handle.current?.write(main);
    onWriting();
  }, [writeOnOpen, main, handle, onWriting]);

  return (
    <PageTextProvider value={env}>
      <DrawEditor
        profile={BOOK_PAGE_PROFILE}
        document={page.draw}
        blobs={p.blobs}
        past={p.past}
        onChange={p.onChange}
        onSelection={p.onSelection}
        onSaveShortcut={p.onSaveShortcut}
        titleMenu={p.title}
        handle={handle}
        {...tone}
        kit={p.kit}
        marks={marks}
        fonts={fonts}
        rich={rich}
        insert={ROOM_PICTURES}
        {...(history && { history })}
        layerMenu={ids => <BookItems ids={ids} page={page} handle={handle} onImportant={p.onImportant} />}
        onMessage={(m: EditorMessage) => say(m.text)}
      />
    </PageTextProvider>
  );
}
