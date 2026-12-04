// The fonts an SVG embeds (design.md § 8): those of the document's visible texts, each as its family name and its
// woff2 file in base64 (`toSvg` writes them as `@font-face`). A font with no file is left out: the SVG names its family
// and falls back on the generic one.
import type { DrawDocument, FontKey, SvgFonts } from '@slopesque/draw';
import { FONT_FAMILIES, fontFile } from './families';

const CHUNK = 0x8000;
export function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += CHUNK) s += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  return btoa(s);
}

/** The first family of a CSS list: `'Caveat', cursive` gives `Caveat`. */
const familyName = (css: string) =>
  css
    .split(',')[0]
    ?.trim()
    .replace(/^['"]|['"]$/g, '') ?? css;

export async function svgFonts(doc: DrawDocument): Promise<SvgFonts> {
  const used = new Set<FontKey>(doc.layers.flatMap(l => (l.kind === 'text' && !l.hidden ? [l.font] : [])));
  const fonts: Partial<Record<FontKey, { family: string; woff2: string }>> = {};
  await Promise.all(
    [...used].map(async key => {
      const file = await fontFile(key);
      if (file) fonts[key] = { family: familyName(FONT_FAMILIES[key]), woff2: toBase64(new Uint8Array(file)) };
    }),
  );
  return fonts;
}
