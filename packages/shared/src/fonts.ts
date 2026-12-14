// The bundled fonts (OFL, Apache 2.0 for Permanent Marker), the handwritten ones first, then the others, then the six
// easy to read for children (Andika, Atkinson Hyperlegible, Lexend, Nunito, Baloo 2, Playpen Sans); shared by the
// drawing document, the rich text and the book. Their files and names live with the drawing editor (apps/web
// features/draw/editor/fonts/), each loaded only when a text needs it.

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
  'andika',
  'atkinson',
  'lexend',
  'nunito',
  'baloo',
  'playpen',
] as const;
export type FontKey = (typeof FONT_KEYS)[number];
