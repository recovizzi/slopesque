// The fonts an SVG embeds (design.md § 8): those of the document's visible texts, each as its family name and the
// woff2 files of the weights its texts use (`fontBytes`: the files bundled with the editor), in base64 (`toSvg` writes
// them as `@font-face`). A font whose files cannot be read is left out: the SVG names its family and falls back on
// the generic one (a font its host brings too: its bytes are the host's).
import type { DrawDocument, FontKey, SvgFont, SvgFonts } from '@slopesque/draw';
import { fontBytes, fontOf, isHostFont, type FontFile } from './families';

const CHUNK = 0x8000;
export function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += CHUNK) s += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  return btoa(s);
}

/** A file covers a weight: its own (« 400 »), or within its range (« 400 700 »). */
export function covers(file: FontFile, weight: number): boolean {
  const [lo, hi = lo] = file.weight.split(' ').map(Number);
  return weight >= lo && weight <= hi;
}

export async function svgFonts(doc: DrawDocument): Promise<SvgFonts> {
  const weights = new Map<FontKey, Set<number>>();
  for (const l of doc.layers)
    if (l.kind === 'text' && !l.hidden && !isHostFont(l.font))
      weights.set(l.font, (weights.get(l.font) ?? new Set()).add(l.weight));
  const fonts: Partial<Record<FontKey, SvgFont>> = {};
  await Promise.all(
    [...weights].map(async ([key, used]) => {
      const files = await fontBytes(key).catch(() => []);
      const wanted = files.filter(f => [...used].some(w => covers(f.file, w)));
      if (!wanted.length) return;
      fonts[key] = {
        family: fontOf(key).family,
        files: wanted.map(f => ({ woff2: toBase64(new Uint8Array(f.bytes)), weight: f.file.weight })),
      };
    }),
  );
  return fonts;
}
