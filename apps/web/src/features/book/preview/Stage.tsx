// The engine's React host (spec T-109): the canvas, rendered by React and given to the 3D engine (no element built by
// hand); one engine per book's shape — a page added, another format, other overrides make a new one on a new canvas —,
// its pictures from the render pipeline (source.ts), its textures told when a picture changes. Disposed when the host
// goes (the studio or the app closed): its WebGL context released (T-106).
import { useEffect, useEffectEvent, useRef, type RefObject } from 'react';
import type { Book } from '@slopesque/book';
import type { BookEngine, EngineEvent, TextureKey } from '@slopesque/book-reader';
import { reducedMotion } from '../../../lib/motion';
import { PRIORITY, type BookRenders } from '../render';
import type { Reader } from './reader';
import { engineBook, keysOf } from './source';

export interface StageProps {
  reader: Reader;
  renders: BookRenders;
  /** The open book (the pipeline told when it changes). */
  book: Book;
  thumbs: ReadonlyMap<string, Blob>;
  /** What makes a new engine (the book's shape), as a text. */
  shape: string;
  test: boolean;
  /** Where the engine is kept for its host's buttons. */
  engineRef: RefObject<BookEngine | null>;
  /** The engine made, or gone (null). */
  onEngine?: (e: BookEngine | null) => void;
  label: string;
  onEvent(e: EngineEvent): void;
  onHover(side: 'left' | 'right' | null): void;
  /** The share of the pictures asked that came (null: none waiting). */
  onProgress(share: number | null): void;
}

/** How urgent a texture is for the spread shown (its pages first, then the spreads beside it). */
function urgency(reader: Reader, e: BookEngine | null, key: TextureKey): number {
  if (!e) return PRIORITY.near;
  const at = e.reading.position;
  const slots = (p: number) => (p < 0 || p > e.dims.leaves ? [] : reader.spreadSlots(e.dims, p).map(reader.pageKey));
  if (slots(at).includes(key)) return PRIORITY.shown;
  return [...slots(at - 1), ...slots(at + 1)].includes(key) ? PRIORITY.near : PRIORITY.far;
}

export function Stage({
  reader,
  renders,
  book,
  thumbs,
  shape,
  test,
  engineRef,
  onEngine,
  label,
  onEvent,
  onHover,
  onProgress,
}: StageProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const told = useEffectEvent(onEvent);
  const progress = useEffectEvent(onProgress);
  const thumbsNow = useEffectEvent(() => thumbs);
  const engineMade = useEffectEvent((e: BookEngine | null) => onEngine?.(e));

  // before the engine: a new engine reads the book as it is now; pages moved, their places shown again
  useEffect(() => {
    const was = renders.book;
    if (was === book) return;
    renders.setBook(book);
    book.pages.forEach((p, i) => was.pages[i]?.id !== p.id && engineRef.current?.invalidate(`p${i}`));
  }, [renders, book, engineRef]);

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    let made: BookEngine | null = null;
    const count = { asked: 0, given: 0 };
    const source = engineBook(reader, renders, {
      thumbs: thumbsNow(),
      priority: key => urgency(reader, made, key),
      ready: key => made?.invalidate(key),
      busy: delta => {
        if (delta > 0) count.asked++;
        else count.given++;
        if (count.given >= count.asked) count.asked = count.given = 0;
        progress(count.asked ? count.given / count.asked : null);
      },
    });
    made = new reader.BookEngine({
      canvas: c,
      book: source,
      keys: c,
      test,
      panel: true,
      reducedMotion: reducedMotion(),
      arrival: false,
    });
    const e = made;
    engineRef.current = e;
    engineMade(e);
    const off = [e.on(ev => told(ev)), renders.on(what => keysOf(renders.book, what).forEach(k => e.invalidate(k)))];
    return () => {
      off.forEach(f => f());
      if (engineRef.current === e) engineRef.current = null;
      engineMade(null);
      e.dispose();
    };
  }, [reader, renders, shape, test, engineRef]);

  return (
    <canvas
      ref={canvas}
      className="mph-preview-canvas"
      tabIndex={0}
      aria-label={label}
      onPointerMove={ev => {
        const r = ev.currentTarget.getBoundingClientRect();
        const hit = engineRef.current?.hit(ev.clientX - r.left, ev.clientY - r.top);
        onHover(hit?.zone === 'page' ? hit.side : null);
      }}
      onPointerLeave={() => onHover(null)}
    />
  );
}
