// The tone of the glass an interface wears (openspec add-draw-motion, « Ton du verre : sombre et givré »): `dark` (the
// default: the image viewer's, Dessin's by default) or `frost` (a light glass with a dark ink). An interface that has a
// tone (the Dessin editor) carries it on its root as `data-glass` (glass.css and tokens.css redefine the glass's tokens
// there) and shares it with `GlassToneProvider`; what it opens out of its root, in <body> — a Floating, a Menu or a
// Modal in `tone="glass"` —, reads it with `useGlassTone` and carries the same `data-glass`, so that it is as frosted as
// the interface that opened it. Without a provider (the viewer): null, no attribute, the glass is dark.
// Props: tone, children. Attribute: `data-glass`.
import { createContext, useContext, type ReactNode } from 'react';

export type GlassTone = 'dark' | 'frost';

const Tone = createContext<GlassTone | null>(null);

export const GlassToneProvider = ({ tone, children }: { tone: GlassTone; children: ReactNode }) => (
  <Tone value={tone}>{children}</Tone>
);

/** The tone of the interface this piece is in, or null (no interface gives one: the dark glass). */
export const useGlassTone = () => useContext(Tone);
