// The bundled fonts' entry, the drawing editor's second and light one (openspec: add-book-app, T-161b): their names,
// CSS families and files (families.ts), loaded on demand with FontFace into the page's fonts (load.ts). Another
// feature that writes with them (the rich text's « Police », the book) imports this, never the editor's entry, which
// brings Fabric; scripts/draw-boundaries.mjs lets this one through.
export { FONT_FAMILIES, FONTS, fontOf, fontStack, type FontFamily } from './families';
export { fontReady, loadFonts, onFontReady } from './load';
