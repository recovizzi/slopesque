// What the engine's tests share: a book's dimensions from the default preset.
import { COVER_GEOMETRY, TRIM_MM } from '@slopesque/book/geometry';
import { bookDims, sheetsBySide, type BookDims } from './book/layout.js';
import type { Binding } from '@slopesque/book';
import { HARDCOVER } from '@slopesque/book/reader-rules';
import { DEFAULT_PRESET } from './preset.js';
import type { Pose } from './scene/book-pose.js';
import type { Flipper } from './turns/flipper.js';
import { flipSettings } from './turns/settings.js';

export const dims = (sheets = 6, shape: keyof typeof TRIM_MM = 'square', binding: Binding = HARDCOVER): BookDims =>
  bookDims(TRIM_MM[shape], sheets, COVER_GEOMETRY, DEFAULT_PRESET.book, binding);

/** A soft cover's dimensions (« non relié »). */
export const stapledDims = (sheets = 6, shape: keyof typeof TRIM_MM = 'square'): BookDims =>
  bookDims(TRIM_MM[shape], sheets, COVER_GEOMETRY, DEFAULT_PRESET.book, STAPLED, DEFAULT_PRESET.softCover.thicknessCm);

const STAPLED: Binding = { kind: 'stapled', finish: 'print' };
export const PERFECT: Binding = { kind: 'perfectBound', finish: 'print' };

/** A perfect bound book's dimensions (« dos carré collé »). */
export const perfectDims = (sheets = 24, shape: keyof typeof TRIM_MM = 'square'): BookDims =>
  bookDims(TRIM_MM[shape], sheets, COVER_GEOMETRY, DEFAULT_PRESET.book, PERFECT, DEFAULT_PRESET.softCover.thicknessCm);

export const settings = (d: BookDims = dims(), reduced = false) => flipSettings(d, DEFAULT_PRESET.curl, reduced);

/** The pose of a book for the leaves' state `f`, its blocks settled, from the default preset (a part of it changed). */
export const restPose = (d: BookDims, f: Flipper, extra: Partial<Pose> = {}): Pose => {
  const side = sheetsBySide(d, f.left);
  return {
    flipper: f,
    shown: side,
    target: side,
    curl: DEFAULT_PRESET.curl,
    segments: [8, 2],
    dim: { left: 0, right: 0 },
    stiffness: DEFAULT_PRESET.softCover.stiffness,
    rise: null,
    gutterCm: DEFAULT_PRESET.book.gutterCm,
    ...extra,
  };
};
