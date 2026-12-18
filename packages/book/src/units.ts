// Units. The book's model is in millimetres; a page's drawing is in pixels at 300 dpi (1 px = 1 point of a 300 dpi
// print), so what is printed is the drawing 1:1 and a text size in points is a plain product. A PDF is in points.

/** The dots of a 300 dpi print per inch. */
export const PRINT_DPI = 300;

/** Pixels per millimetre at 300 dpi (11.811…). */
export const PX_PER_MM = PRINT_DPI / 25.4;

/** The drawing's pixels per point (1 pt = 1/72 in). */
export const PX_PER_PT = PRINT_DPI / 72;

/** Points per millimetre, and millimetres per point. */
export const PT_PER_MM = 72 / 25.4;
export const MM_PER_PT = 25.4 / 72;

/** Pixels of a length in millimetres. */
export const px = (millimetres: number): number => millimetres * PX_PER_MM;

/** A box in millimetres as the drawing's pixels. */
export const pxRect = <R extends { x: number; y: number; w: number; h: number }>(r: R) => ({
  x: px(r.x),
  y: px(r.y),
  w: px(r.w),
  h: px(r.h),
});

/** Millimetres of a length in pixels. */
export const mm = (pixels: number): number => pixels / PX_PER_MM;
