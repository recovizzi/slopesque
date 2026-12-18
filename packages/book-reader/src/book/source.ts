// What the engine shows: a book as the engine needs it (its size, its text, its presentation, its preset) and where
// its pictures come from. A manifest gives one (`manifest.ts`), the studio another (its pages rasterized), the lab and
// the demo a third (generated pictures). The engine never reads a book's files itself.
import type { CoverGeometry, Presentation, RenderPreset } from '@slopesque/book';
import type { ManifestSound } from '@slopesque/book/sound';
import type { Lang } from '../i18n.js';
import type { Level, TextureKey } from '../textures/keys.js';

/** A picture the engine can decode (`createImageBitmap`). */
export type Picture = ImageBitmap | Blob | ImageData | HTMLCanvasElement | HTMLImageElement | OffscreenCanvas;

export interface PictureSize {
  w: number;
  h: number;
}

export interface BookSource {
  /** A texture in one of its definitions; null when the book has none (an endpaper left plain, say). */
  load(key: TextureKey, level: Level): Promise<Picture | null>;
  /** Its size in pixels before it is decoded (the memory plan counts with it); null when the book has none. */
  size(key: TextureKey, level: Level): PictureSize | null;
}

/** How the book is bound (as `Book.binding`): a hard cover — boards, overhang, spine —, a soft one like a magazine's,
 *  its covers leaves that bend like the pages, printed (a light sheen) or of paper (matte), or a soft cover glued
 *  around a flat spine (`perfectbound`). */
export type EngineBinding =
  | { kind: 'hardcover' }
  | { kind: 'softcover'; finish: 'print' | 'paper' }
  | { kind: 'perfectbound'; finish: 'print' | 'paper' };

export const HARDCOVER: EngineBinding = { kind: 'hardcover' };

export interface EngineBook {
  title: string;
  author: string;
  lang: Lang;
  trimMm: { w: number; h: number };
  binding: EngineBinding;
  /** A hard cover's board and the wrap its cover textures were drawn with (a soft cover's textures are its face). */
  cover: CoverGeometry;
  sheets: number;
  /** The pages' text for assistive technology, by page slot (1…2n the interior pages). */
  text: { pageIndex: number; plain: string }[];
  presentation: Presentation;
  preset: RenderPreset;
  source: BookSource;
  /** Its sounds (the manifest's; absent or null: a silent book). The audio plays them, not the engine. */
  sound?: ManifestSound | null;
}

/** The long side of a small texture (spec T-092: every page exists in 512 px). */
export const LOW_SIDE = 512;

/** The size of the small definition of a picture of this size. */
export function lowSize(full: PictureSize): PictureSize {
  const k = Math.min(1, LOW_SIDE / Math.max(full.w, full.h));
  return { w: Math.max(1, Math.round(full.w * k)), h: Math.max(1, Math.round(full.h * k)) };
}
