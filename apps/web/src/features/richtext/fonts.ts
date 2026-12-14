// The fonts a document is written in (openspec: add-book-app, « Polices dans le Texte riche », T-161b): the bundled
// ones, whose names, families and files are the drawing editor's (its light fonts entry: never the editor itself),
// loaded on demand — when a document that uses one shows, when the « Police » menu opens —, never all at start; a
// book's own font by its family (the book declares it). The same everywhere: editor, preview, reader, card.
import { useEffect } from 'react';
import { fontCss, type FontKey, type FontRef } from '@slopesque/shared';
import { FONTS, fontStack, loadFonts } from '../draw/editor/fonts';

/** The bundled fonts, in their order (the handwritten ones first): key, label, kind. */
export const BUNDLED_FONTS = FONTS;

/** A bundled font's CSS `font-family`. */
export const bundledFamily = (key: FontKey) => fontStack(key);

/** A font's CSS `font-family`: a bundled one's stack, a book's own family. */
export const familyOf = (f: FontRef) => fontCss(f, fontStack);

/** A font's name in a list: a bundled one's label, a book's own family. */
export const fontLabel = (f: FontRef) => (f.kind === 'builtin' ? FONTS.find(x => x.key === f.key)!.label : f.family);

/** Loads these bundled fonts (each once) while they are shown. */
export function useFonts(keys: readonly FontKey[]) {
  const id = keys.join(' ');
  useEffect(() => {
    if (id) void loadFonts(id.split(' ') as FontKey[]);
  }, [id]);
}

/** Loads every bundled font (the « Police » menu shows each name in its own). */
export const loadBundledFonts = () => loadFonts(FONTS.map(f => f.key));
