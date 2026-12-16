// The open book as the 3D engine reads it (openspec add-book-app design.md § 7, § 15): its size, binding, presentation
// and preset (the default one with the book's overrides), and its pictures from the render pipeline — a texture of a
// page, a cover, the spine (a hard cover's: a soft book has none) or an endpaper is its picture for the 3D book's
// target (`screen`, `screen-hd`; small: `screen-low`).
// A page with no small picture yet is shown first by its thumbnail, made larger (the M0 decision: the preview opens at
// once), while its picture is rendered; then the engine is told to take it. The spread shown is rendered first.
import { isSoft, sheetsOf, type Binding, type Book } from '@slopesque/book';
import type { EngineBook, Level, TextureKey } from '@slopesque/book-reader';
import { ENDPAPER, PRIORITY, screenTarget, SPINE, type BookRenders } from '../render';
import type { Reader } from './reader';

/** What the render pipeline calls the thing a texture shows: a page's id, the spine (none: a soft book), the
 *  endpapers. */
export function thingOf(book: Pick<Book, 'pages' | 'binding'>, key: TextureKey): string | null {
  if (key === 'spine') return isSoft(book) ? null : SPINE;
  if (key === 'endpaper-front' || key === 'endpaper-back') return ENDPAPER;
  return book.pages[Number(key.slice(1))]?.id ?? null;
}

/** The textures that show a thing (both endpapers are the same drawing). */
export function keysOf(book: Pick<Book, 'pages'>, what: string): TextureKey[] {
  if (what === SPINE) return ['spine'];
  if (what === ENDPAPER) return ['endpaper-front', 'endpaper-back'];
  const slot = book.pages.findIndex(p => p.id === what);
  return slot < 0 ? [] : [`p${slot}`];
}

/** The longest side `spec` gives a box. */
const scaled = (box: { w: number; h: number }, maxSide: number | null) => {
  const k = maxSide === null ? 1 : Math.min(1, maxSide / Math.max(box.w, box.h));
  return { w: Math.max(1, Math.round(box.w * k)), h: Math.max(1, Math.round(box.h * k)) };
};

export interface SourceOptions {
  /** The pages' thumbnails (an interior page's is its finished page, as its texture). */
  thumbs: ReadonlyMap<string, Blob>;
  /** How urgent a texture is (the spread shown first). */
  priority(key: TextureKey): number;
  /** A texture's picture is ready after its thumbnail was shown: the engine takes it again. */
  ready(key: TextureKey): void;
  /** A picture asked (+1), then given (-1): what the preview's meter counts. */
  busy?(delta: 1 | -1): void;
}

/** The engine's book of an open book. */
export function engineBook(reader: Reader, renders: BookRenders, o: SourceOptions): EngineBook {
  const book = renders.book;
  // the pages as they are now (reordered, the same shape: the same engine)
  const now = () => renders.book;
  const interior = (what: string) => now().pages.find(p => p.id === what)?.role === 'interior';
  const engine: EngineBook & { binding: Binding } = {
    title: book.title,
    author: book.author,
    lang: book.language,
    trimMm: book.format.trimMm,
    binding: book.binding,
    cover: book.cover,
    sheets: sheetsOf(book),
    text: [],
    presentation: book.presentation,
    preset: reader.resolvePreset(book.renderOverrides),
    source: {
      size(key, level) {
        const what = thingOf(now(), key);
        const spec = what && renders.spec(what, level === 'full' ? screenTarget(now()) : 'screen-low');
        return spec ? scaled(spec.box, spec.maxSide) : null;
      },
      async load(key, level) {
        o.busy?.(1);
        try {
          return await load(key, level);
        } finally {
          o.busy?.(-1);
        }
      },
    },
  };
  return engine;
  async function load(key: TextureKey, level: Level): Promise<Blob | null> {
    const what = thingOf(now(), key);
    if (!what) return null;
    if (level === 'full') return renders.picture(what, screenTarget(now()), o.priority(key));
    const small = await renders.cached(what, 'screen-low');
    if (small) return small;
    const thumb = interior(what) ? o.thumbs.get(what) : undefined;
    const making = renders.picture(what, 'screen-low', thumb ? PRIORITY.far : o.priority(key));
    if (!thumb) return making;
    void making.then(b => b && o.ready(key)).catch(() => {});
    return thumb;
  }
}
