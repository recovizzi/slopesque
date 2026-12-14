// The fonts of a book's page (openspec add-book-app, book-app « Polices importées »; spec F-078): the book's imported
// fonts declared in the page's fonts while the studio shows it (FontFace, their files given by the studio as object
// URLs), and every face a rich text's picture may embed — the bundled ones and the book's.
import { useEffect } from 'react';
import { FONTS } from '../../draw/editor/fonts';
import type { FontSource } from '../raster';

/** A face of the book's own fonts: its family, weight, style and the address of its file. */
export interface BookFace {
  family: string;
  weight: number;
  style: 'normal' | 'italic';
  url: string;
}

/** The family as CSS names it (the rich text's `fontCss`, the editor's `fontStack`: no quote, no backslash). */
export const cssFamily = (family: string) => family.replace(/['"\\]/g, '');

/** Every face a rich text may be drawn in: the bundled fonts' files, then the book's. */
export function fontSources(faces: readonly BookFace[]): FontSource[] {
  return [
    ...FONTS.flatMap(f =>
      f.files.map(file => ({ family: f.family, url: file.url, weight: file.weight, style: 'normal' as const })),
    ),
    ...faces.map(f => ({ family: cssFamily(f.family), url: f.url, weight: String(f.weight), style: f.style })),
  ];
}

/** The book's faces declared in the page's fonts while mounted (a list changed: declared again). */
export function useBookFaces(faces: readonly BookFace[]) {
  useEffect(() => {
    if (typeof FontFace === 'undefined' || !document.fonts) return;
    const added = faces.map(
      f =>
        new FontFace(cssFamily(f.family), `url(${JSON.stringify(f.url)})`, {
          weight: String(f.weight),
          style: f.style,
        }),
    );
    for (const face of added) {
      document.fonts.add(face);
      face.load().catch(() => console.warn('A font of the book does not load', face.family));
    }
    return () => {
      for (const face of added) document.fonts.delete(face);
    };
  }, [faces]);
}
