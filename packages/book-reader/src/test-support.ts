// What the engine's tests share: a book's dimensions from the default preset.
import { COVER_GEOMETRY, TRIM_MM } from '@slopesque/book/geometry';
import { bookDims, type BookDims } from './book/layout.js';
import { HARDCOVER, type EngineBinding } from './book/source.js';
import { DEFAULT_PRESET } from './preset.js';
import { flipSettings } from './turns/settings.js';

export const dims = (
  sheets = 6,
  shape: keyof typeof TRIM_MM = 'square',
  binding: EngineBinding = HARDCOVER,
): BookDims => bookDims(TRIM_MM[shape], sheets, COVER_GEOMETRY, DEFAULT_PRESET.book, binding);

/** A soft cover's dimensions (« non relié »). */
export const softDims = (sheets = 6, shape: keyof typeof TRIM_MM = 'square'): BookDims =>
  bookDims(TRIM_MM[shape], sheets, COVER_GEOMETRY, DEFAULT_PRESET.book, SOFT, DEFAULT_PRESET.softCover.thicknessCm);

const SOFT: EngineBinding = { kind: 'softcover', finish: 'print' };
export const PERFECT: EngineBinding = { kind: 'perfectbound', finish: 'print' };

/** A perfect bound book's dimensions (« dos carré collé »). */
export const perfectDims = (sheets = 24, shape: keyof typeof TRIM_MM = 'square'): BookDims =>
  bookDims(TRIM_MM[shape], sheets, COVER_GEOMETRY, DEFAULT_PRESET.book, PERFECT, DEFAULT_PRESET.softCover.thicknessCm);

export const settings = (d: BookDims = dims(), reduced = false) => flipSettings(d, DEFAULT_PRESET.curl, reduced);
