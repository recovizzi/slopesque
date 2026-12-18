// The bundled fonts (openspec add-draw-app « Texte et polices », add-book-app T-161b): sixteen families, their names,
// CSS families and files (families.ts), loaded on demand with FontFace into the page's fonts (load.ts), and the one
// an imported text's CSS family asks for (match.ts). The drawing editor, the rich text's « Police » and the book write
// with them: each imports this entry, never a file inside (scripts/draw-boundaries.mjs); the fonts import neither a
// feature nor the shell.
export {
  EASY_FONTS,
  FONT_FAMILIES,
  FONTS,
  fontBytes,
  fontFiles,
  fontLabel,
  fontOf,
  fontStack,
  type FontFamily,
  type FontFile,
} from './families';
export { isHostFont } from '@slopesque/draw';
export { drawFonts, fontReady, fontsGeneration, loadFonts, onFontReady } from './load';
export { matchFont } from './match';
