// The bundled fonts (OFL), the handwritten ones first, shared by the drawing document, the rich text and the book. Their
// files and names live with the drawing editor (apps/web features/draw/editor/fonts/).

export const FONT_KEYS = [
  'caveat',
  'patrick',
  'pacifico',
  'marker',
  'inter',
  'lora',
  'playfair',
  'bebas',
  'fredoka',
  'mono',
] as const;
export type FontKey = (typeof FONT_KEYS)[number];
