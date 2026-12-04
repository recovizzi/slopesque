// The CSS families of the document's fonts (design.md § 14), the handwritten ones first. The font files themselves
// (OFL woff2, loaded by FontFace before painting) come with the text tool (M2): until then, the fallback of each
// family is the one the browser has.
import type { FontKey } from '@slopesque/draw';

export const FONT_FAMILIES: Readonly<Record<FontKey, string>> = {
  caveat: "'Caveat', cursive",
  patrick: "'Patrick Hand', cursive",
  pacifico: "'Pacifico', cursive",
  marker: "'Permanent Marker', cursive",
  inter: "'Inter', sans-serif",
  lora: "'Lora', serif",
  playfair: "'Playfair Display', serif",
  bebas: "'Bebas Neue', sans-serif",
  fredoka: "'Fredoka', sans-serif",
  mono: "'JetBrains Mono', monospace",
};

/** The woff2 file of a font (OFL, bundled with the app), for the SVG export that embeds it; null while the font is not
 *  bundled (the SVG then names the family with its generic fallback). */
export function fontFile(key: FontKey): Promise<ArrayBuffer | null> {
  void key;
  return Promise.resolve(null);
}
