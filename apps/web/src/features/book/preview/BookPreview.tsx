// « Voir le livre » (spec F-101 to F-103b, T-104, T-106, T-109): the open book in 3D over the whole pane, on the page
// asked, from the render pipeline's pictures. Its host (the studio's bar) keeps it mounted while the book is open: the
// engine stays loaded, paused while the preview is closed or the app hidden, and goes with its host (its context
// released). Closing it (Escape — before the panel —, Ctrl+Entrée, Tab on the book, ✕) gives back the page shown;
// « Éditer cette page » the page under the mouse, else the right one (a version read has none). The book's sound plays
// while it is open (Sound.tsx). No WebGL 2, or its context not back: the pages side by side (FlatSpread), said once.
// `inset`: the same book small inside its host's box (« Terminer »'s live preview of the presentation), without its
// controls nor its keys, on the page asked as it changes. An engine that does not load says so in its place, with
// « Réessayer » (PreviewBoundary.tsx).
import { sheetsOf, type Book } from '@slopesque/book';
import type { BookEngine } from '@slopesque/book-reader';
import { Suspense, use, useEffect, useEffectEvent, useRef, useState } from 'react';
import { cls, LoadingState, Note, useEscape, useFullscreen } from '../../../design';
import { useAppShown } from '../../apps/api';
import type { BookRenders } from '../render';
import { Controls } from './Controls';
import { FlatSpread } from './FlatSpread';
import { useIdle, useShort, useToggleKeys } from './hooks';
import { pageAt, positionOf } from './places';
import { loadReader, testMode, type Reader } from './reader';
import { CloseKeys, PreviewBoundary } from './PreviewBoundary';
import { PreviewSound, type SoundBytes } from './Sound';
import { Stage } from './Stage';

export interface BookPreviewProps {
  /** The open book's pictures (its host makes them, and gives them the book's changes: `edited`). */
  renders: BookRenders;
  book: Book;
  open: boolean;
  /** The page it opens on (null: the first spread). */
  page: string | null;
  /** The pages' thumbnails, shown while their pictures are made. */
  thumbs?: ReadonlyMap<string, Blob>;
  /** A sound's bytes (the book's sounds play while the preview is open; none: silent). */
  sound?: SoundBytes;
  /** « Éditer cette page »: the page to edit (absent: a version read, nothing to edit). */
  onEdit?: (pageId: string | null) => void;
  /** Closed: the page shown (the host's page follows the reader). */
  onClose(pageId: string | null): void;
  /** Small, in its host's box: no controls, no keys, the page asked followed. */
  inset?: boolean;
}

const NO_THUMBS: ReadonlyMap<string, Blob> = new Map();

/** What makes a new engine: the book's size, binding and pages, its preset, its pictures' definition. */
const shapeOf = (b: Book) =>
  JSON.stringify([
    b.format,
    b.binding,
    b.cover,
    sheetsOf(b),
    b.renderOverrides,
    b.language,
    b.presentation.textureQuality,
  ]);

export function BookPreview(p: BookPreviewProps) {
  const [seen, setSeen] = useState(p.open);
  // the engine asked once for this preview: a failure stays said until « Réessayer » asks it again
  const [reader, setReader] = useState<Promise<Reader> | null>(null);
  if (p.open && !reader) setReader(loadReader());
  if (p.open && !seen) setSeen(true);
  if (!seen || !reader) return null;
  // open over its host: Escape and its keys close it even before its book is there (failed, or coming)
  const close = p.open && !p.inset ? () => p.onClose(p.page) : null;
  return (
    <div
      className={cls('mph-preview', p.inset && 'is-inset')}
      hidden={!p.open}
      role={p.inset ? 'group' : 'dialog'}
      aria-label={`Aperçu de « ${p.book.title} »`}
    >
      <PreviewBoundary onRetry={() => setReader(loadReader())} {...(close && { onClose: close })}>
        <Suspense
          fallback={
            <>
              {close && <CloseKeys onClose={close} />}
              <LoadingState>Le livre arrive…</LoadingState>
            </>
          }
        >
          <Loaded {...p} reader={reader} />
        </Suspense>
      </PreviewBoundary>
    </div>
  );
}

function Loaded(p: BookPreviewProps & { reader: Promise<Reader> }) {
  const { renders, book, open, page, thumbs = NO_THUMBS, sound, onEdit, onClose, inset } = p;
  const reader = use(p.reader);
  const engine = useRef<BookEngine | null>(null);
  const [made, setMade] = useState<BookEngine | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const side = useRef<'left' | 'right' | null>(null);
  const [test] = useState(testMode);
  const [flat, setFlat] = useState<'no' | 'webgl' | 'lost'>(() => (reader.webgl2Available() ? 'no' : 'webgl'));
  const shown = useAppShown('book');
  const shape = shapeOf(book);
  const dims = reader.bookDims(
    book.format.trimMm,
    sheetsOf(book),
    book.cover,
    reader.resolvePreset(reader.DEFAULT_PRESET, book.renderOverrides).book,
  );
  const [at, setAt] = useState({ open, page, position: positionOf(reader, book, dims, page) });
  if (at.open !== open || (inset && at.page !== page))
    setAt({ open, page, position: open ? positionOf(reader, book, dims, page) : at.position });
  const position = Math.min(Math.max(0, at.position), dims.leaves);
  const label = reader.spreadLabel(book.language, reader.spreadView(dims, position), 2 * sheetsOf(book));
  const [loading, setLoading] = useState<number | null>(null);
  const [idle, poke] = useIdle(open);
  const [short, measure] = useShort();
  const [fullscreen, toggleFullscreen] = useFullscreen(root);

  const close = () => onClose(pageAt(reader, book, dims, position, null));
  useEscape(close, open && !inset);
  useToggleKeys(open && !inset, close);

  const startAt = useEffectEvent(() => position);
  useEffect(() => {
    const e = engine.current;
    if (!open || !shown) return e?.pause();
    if (e) {
      e.resume();
      e.goTo(startAt());
    }
    if (!inset) root.current?.querySelector<HTMLElement>('.mph-preview-canvas, .mph-preview-flat')?.focus();
  }, [open, shown, shape, flat, inset]);

  // inset: the page asked shown as it changes (« Livre fermé », « Livre ouvert »)
  useEffect(() => {
    if (inset) engine.current?.goTo(at.position);
  }, [inset, at.position]);

  useEffect(() => engine.current?.setBackground(book.presentation.background), [book.presentation.background, shape]);

  const go = (step: 1 | -1) => {
    poke();
    const e = engine.current;
    if (flat === 'no' && e) return step > 0 ? e.next() : e.prev();
    setAt(a => ({ ...a, position: Math.min(Math.max(0, a.position + step), dims.leaves) }));
  };

  return (
    <div
      ref={el => {
        root.current = el;
        return measure(el);
      }}
      className="mph-preview-body"
      data-idle={idle || undefined}
      onPointerMove={poke}
      onPointerDown={poke}
      onKeyDown={poke}
    >
      {flat === 'no' ? (
        <Stage
          key={shape}
          reader={reader}
          renders={renders}
          book={book}
          thumbs={thumbs}
          shape={shape}
          test={test}
          engineRef={engine}
          onEngine={setMade}
          label={`${book.title} · ${label}`}
          onEvent={ev => {
            if (ev.type === 'spread') {
              side.current = null;
              setAt(a => ({ ...a, position: ev.position }));
            } else if (ev.type === 'fallback') setFlat('lost');
          }}
          onHover={s => {
            if (s) side.current = s;
          }}
          onProgress={setLoading}
        />
      ) : (
        <>
          <FlatSpread reader={reader} renders={renders} dims={dims} position={position} />
          <Note tone="pending" className="mph-preview-note">
            {reader.word(book.language, 'noWebgl')}
          </Note>
        </>
      )}
      {!inset && (
        <Controls
          label={label}
          loading={flat === 'no' ? loading : null}
          zoom={flat === 'no'}
          short={short}
          fullscreen={fullscreen}
          first={position <= 0}
          last={position >= dims.leaves}
          sound={
            sound && <PreviewSound reader={reader} engine={made} book={book} open={open} bytes={sound} keys={root} />
          }
          onPrev={() => go(-1)}
          onNext={() => go(1)}
          onZoomIn={() => engine.current?.zoomIn()}
          onZoomOut={() => engine.current?.zoomOut()}
          onFullscreen={toggleFullscreen}
          {...(onEdit && { onEdit: () => onEdit(pageAt(reader, book, dims, position, side.current)) })}
          onClose={close}
        />
      )}
    </div>
  );
}
