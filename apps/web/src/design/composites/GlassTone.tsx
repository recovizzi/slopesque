// The tone of the glass an interface wears (openspec add-draw-motion, « Ton du verre : sombre et givré »): `dark` (the
// default: the image viewer's, Dessin's by default) or `frost` (a light glass with a dark ink). An interface that has a
// tone (the Dessin editor, the Texte riche's) carries it on its root as `data-glass` (glass.css and tokens.css redefine
// the glass's tokens there) and shares it with `GlassToneProvider`; what it opens out of its root, in <body> — a
// Floating, a Menu or a Modal in `tone="glass"` —, reads it with `useGlassTone` and carries the same `data-glass`, so
// that it is as frosted as the interface that opened it. Without a provider (the viewer): null, no attribute, the glass
// is dark. `GlassToneButton`: the one theme button of such an interface — the tone it is and the next one in its
// tooltip, a click asking for the other —, an IconButton (its size, shape and tone the place's).
// Props: tone, children (provider); value, onChange and the IconButton's (button). Attribute: `data-glass`.
import { createContext, useContext, type ReactNode } from 'react';
import { IconButton, type IconButtonProps } from '../primitives/IconButton';

export type GlassTone = 'dark' | 'frost';

const Tone = createContext<GlassTone | null>(null);

export const GlassToneProvider = ({ tone, children }: { tone: GlassTone; children: ReactNode }) => (
  <Tone value={tone}>{children}</Tone>
);

/** The tone of the interface this piece is in, or null (no interface gives one: the dark glass). */
export const useGlassTone = () => useContext(Tone);

/** The theme button's words: the interface it is, and the one a click gives. */
const SAYS: Record<GlassTone, string> = {
  dark: 'Interface sombre — passer à la givrée',
  frost: 'Interface givrée — passer à la sombre',
};

export type GlassToneButtonProps = Omit<IconButtonProps, 'icon' | 'label' | 'onClick' | 'onChange' | 'value'> & {
  /** The interface's tone now. */
  value: GlassTone;
  /** A click: the other tone asked for. */
  onChange(tone: GlassTone): void;
};

export const GlassToneButton = ({ value, onChange, tip = true, ...rest }: GlassToneButtonProps) => (
  <IconButton
    icon="glassTone"
    label={SAYS[value]}
    tip={tip}
    onClick={() => onChange(value === 'dark' ? 'frost' : 'dark')}
    {...rest}
  />
);
