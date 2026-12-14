// Units. The book's model is in millimetres; a page's drawing is in pixels at 300 dpi (1 px = 1 point of a 300 dpi
// print), so what is printed is the drawing 1:1 and a text size in points is a plain product.

/** Pixels per millimetre at 300 dpi (11.811…). */
export const PX_PER_MM = 300 / 25.4;

/** Pixels of a length in millimetres. */
export const px = (millimetres: number): number => millimetres * PX_PER_MM;

/** Millimetres of a length in pixels. */
export const mm = (pixels: number): number => pixels / PX_PER_MM;
