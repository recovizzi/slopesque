// The credit's hieroglyphs (PNG masks, coloured by the theme): the picture of each step, by its code (the file's name).
const FILES = import.meta.glob<string>('./hieroglyphs/*.png', { eager: true, import: 'default' });

export const GLYPH_SRC: Record<string, string> = Object.fromEntries(
  Object.entries(FILES).map(([path, src]) => [/([^/]+)\.png$/.exec(path)![1], src]),
);
