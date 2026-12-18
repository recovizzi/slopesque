// @slopesque/book-reader/demo — a book whose pictures the engine draws itself: the lab's fixtures (square, portrait,
// landscape; hard bound, stapled or perfect bound) before the studio renders real pages, and a book to show when there
// is none (the home animation). A soft cover's pictures are its face, the page's size (no wrap); a stapled book has no
// spine, a perfect bound one's is as wide as its pages make it, its title only on a wide enough spine.
import type { Background, BookShape, Presentation, RenderPreset } from '@slopesque/book';
import {
  COVER_GEOMETRY,
  coverMarks,
  perfectSpineMm,
  SPINE_TEXT_MIN_MM,
  spineWidthMm,
  TRIM_MM,
} from '@slopesque/book/geometry';
import {
  HARDCOVER,
  lowSize,
  type BookSource,
  type EngineBinding,
  type EngineBook,
  type Picture,
  type PictureSize,
} from '../book/source.js';
import type { Lang } from '../i18n.js';
import { DEFAULT_PRESET } from '../preset.js';
import type { Level, TextureKey } from '../textures/keys.js';
import { chartPicture, coverPicture, endpaperPicture, pagePicture, spinePicture } from './pictures.js';

export { CHART, CHART_PAPER, PATCHES } from './pictures.js';

/** The demo book's colour chart: its last interior page, on the left of its last spread. */
export const chartPage = (sheets: number) => ({ slot: 2 * sheets, position: sheets + 1, side: 'left' as const });

export interface DemoOptions {
  shape: BookShape;
  binding: EngineBinding;
  /** Interior pages (rounded up to whole sheets). */
  pages: number;
  title: string;
  author: string;
  lang: Lang;
  background: Background;
  startClosed: boolean;
  /** The long side of a page's full picture (2048 as exported; less is quicker). */
  side: number;
  preset: RenderPreset;
  seed: number;
}

/** The three backgrounds at their default settings (Uni in the cream of the mockups). */
export const DEMO_BACKGROUNDS: Readonly<Record<Background['kind'], Background>> = {
  solid: { kind: 'solid', color: '#efe6d6', intensity: 'normal' },
  starry: { kind: 'starry', density: 0.5, intensity: 'normal' },
  snow: { kind: 'snow', density: 0.5, intensity: 'normal' },
};

export const DEMO_FIXTURES: Readonly<Record<BookShape, Pick<DemoOptions, 'title' | 'author' | 'seed'>>> = {
  square: { title: 'Pipo le petit nuage', author: 'Léa', seed: 3 },
  portrait: { title: 'La forêt des lucioles', author: 'Max', seed: 11 },
  landscape: { title: 'Le voyage de Lou', author: 'Hugo', seed: 23 },
};

const fit = (w: number, h: number, side: number): PictureSize => {
  const k = side / Math.max(w, h);
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
};

export function demoBook(o: Partial<DemoOptions> & { shape: BookShape }): EngineBook {
  const fixture = DEMO_FIXTURES[o.shape];
  const pages = Math.max(2, o.pages ?? 12);
  const sheets = Math.ceil(pages / 2);
  const side = o.side ?? 2048;
  const seed = o.seed ?? fixture.seed;
  const title = o.title ?? fixture.title;
  const author = o.author ?? fixture.author;
  const trimMm = TRIM_MM[o.shape];
  const cover = COVER_GEOMETRY;
  const format = {
    shape: o.shape,
    trimMm,
    bleedMm: 0,
    marginProfile: 'screen' as const,
    safeMm: { outer: 5, inner: 8 },
  };
  const casing = { binding: { kind: 'hardcover' as const }, cover };
  const marks = coverMarks(format, casing, 'cover-front');
  const back = 2 * sheets + 1;
  const hue = (seed * 53) % 360;
  const binding = o.binding ?? HARDCOVER;
  const soft = binding.kind !== 'hardcover';
  const glued = binding.kind === 'perfectBound';
  // a glued spine as wide as the printer makes it, the page's height; a title only when it is wide enough
  const spineMm = glued
    ? { w: perfectSpineMm(2 * sheets), h: trimMm.h }
    : { w: spineWidthMm(sheets, cover), h: trimMm.h + 2 * cover.overhangMm };
  const spineTitle = !glued || spineMm.w >= SPINE_TEXT_MIN_MM ? title : '';

  const fullSize = (key: TextureKey): PictureSize | null => {
    if (key === 'spine') return soft && !glued ? null : fit(spineMm.w, spineMm.h, Math.min(side, 2048));
    if (!soft && (key === 'p0' || key === `p${back}`)) return fit(marks.surface.w, marks.surface.h, side);
    return fit(trimMm.w, trimMm.h, side);
  };
  const draw = (key: TextureKey, s: PictureSize): Picture => {
    const k = s.w / marks.surface.w;
    const face = (b: boolean) => {
      if (soft) return { x: 0, y: 0, w: s.w, h: s.h };
      const m = coverMarks(format, casing, b ? 'cover-back' : 'cover-front').face;
      return { x: m.x * k, y: m.y * k, w: m.w * k, h: m.h * k };
    };
    if (key === 'spine') return spinePicture(Math.max(8, s.w), s.h, spineTitle, hue);
    if (key === 'endpaper-front' || key === 'endpaper-back') return endpaperPicture(s.w, s.h, hue);
    const slot = Number(key.slice(1));
    if (slot === 0) return coverPicture(s.w, s.h, face(false), title, author, false, hue);
    if (slot === back) return coverPicture(s.w, s.h, face(true), title, author, true, hue);
    if (slot === chartPage(sheets).slot) return chartPicture(s.w, s.h);
    return pagePicture(s.w, s.h, slot, seed);
  };
  const source: BookSource = {
    size(key: TextureKey, level: Level) {
      const full = fullSize(key);
      return !full || level === 'full' ? full : lowSize(full);
    },
    async load(key: TextureKey, level: Level) {
      const s = this.size(key, level);
      return s ? draw(key, s) : null;
    },
  };
  const background: Background = o.background ?? { kind: 'starry', density: 0.5, intensity: 'subtle' };
  const presentation: Presentation = {
    background,
    startClosed: o.startClosed ?? true,
    showNavButtons: true,
    showPageIndicator: true,
    textureQuality: 'standard',
    description: '',
  };
  const text = Array.from({ length: 2 * sheets }, (_, i) => ({
    pageIndex: i + 1,
    plain: `Page ${i + 1}. Il était une fois un petit nuage.`,
  }));
  return {
    title,
    author,
    lang: o.lang ?? 'fr',
    trimMm,
    binding,
    cover,
    sheets,
    text,
    presentation,
    preset: o.preset ?? DEFAULT_PRESET,
    source,
  };
}
