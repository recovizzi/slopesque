// The two colours at the bottom left (spec « Couleurs principale et secondaire »; refinement of 2026-12-04: a thin bar,
// the width of the buttons it holds): as in Paint, the primary square in front (a shape's inside, the brush, the
// bucket) and the secondary behind it (an outline, a text) — X crosses them —, swap (X), black and white (D: a toggle
// that gives the colours before back, pressed while on). A click on a colour opens its swatches above it (Swatches);
// a double click, or the swatches' « Couleur avancée », the advanced colour and the effects (AdvancedColour). Every
// pick of one opening of the swatches is one step: the colour, the chosen layers recoloured by the rule, and — when
// they close — the colour among the recent ones.
import { useRef, useState, type KeyboardEvent } from 'react';
import {
  blackWhiteOn,
  rememberColour,
  swapColours,
  toggleBlackWhite,
  type ColourRole,
  type DrawDocument,
  type Paint,
  type Palette,
} from '@slopesque/draw';
import { Glass, IconButton, Popover, Pressable, cls, cssVars } from '../../../../design';
import { useEditor, useEditorStore } from '../store/context';
import { AdvancedColour } from './AdvancedColour';
import { COLOUR_NAMES } from './colour-names';
import { pickColour } from './colour-ops';
import { Swatches } from './Swatches';
import { frameDoc } from '../store/levels';

/** The two colours traded places (X, or its button): the squares cross. */
const crossed = (a: Palette, b: Palette) =>
  a.primary !== b.primary && a.primary === b.secondary && a.secondary === b.primary;

type Opened = { role: ColourRole; advanced: boolean } | null;

export function ColourBar() {
  const store = useEditorStore();
  const palette = useEditor(s => frameDoc(s).palette);
  const [open, setOpen] = useState<Opened>(null);
  // the swaps seen (from any source: the button, X, an undo), to play the crossing again
  const [seen, setSeen] = useState({ palette, swaps: 0 });
  if (seen.palette !== palette) setSeen({ palette, swaps: seen.swaps + (crossed(seen.palette, palette) ? 1 : 0) });
  const picked = useRef(false);
  const bw = blackWhiteOn(palette);
  const swatches = open && !open.advanced ? open.role : null;

  const apply = (f: (doc: DrawDocument) => DrawDocument, gesture?: string) => {
    const s = store.getState();
    s.apply(f(frameDoc(s)), { gesture });
  };
  const pick = (role: ColourRole, colour: Paint) => {
    picked.current = true;
    apply(doc => pickColour(doc, store.getState(), role, colour), `colour:${role}`);
  };
  /** The swatches close (then `next` opens): the colour chosen joins the recent ones, in the same step. */
  const close = (next: Opened = null) => {
    if (swatches && picked.current) apply(doc => rememberColour(doc, doc.palette[swatches]), `colour:${swatches}`);
    picked.current = false;
    store.getState().endGesture();
    setOpen(next);
  };
  /** Escape on the bar closes the swatches only (the editor would also let go of the chosen layers). */
  const escape = (e: KeyboardEvent) => {
    if (e.key !== 'Escape' || !swatches) return;
    e.stopPropagation();
    close();
  };
  const swatch = (role: ColourRole) => (
    <Pressable
      className={cls(
        'draw-swatch',
        `is-${role}`,
        swatches === role && 'is-editing',
        palette[role] === null && 'is-none',
      )}
      style={cssVars({ 'draw-swatch': palette[role] ?? 'transparent' })}
      aria-label={COLOUR_NAMES[role].label}
      aria-expanded={swatches === role}
      data-tip={COLOUR_NAMES[role].tip}
      onClick={() => close(swatches === role ? null : { role, advanced: false })}
      onDoubleClick={() => close({ role, advanced: true })}
    />
  );
  return (
    <>
      <Popover
        open={swatches !== null}
        onClose={() => close()}
        className="draw-colours-wrap"
        trigger={
          <Glass className="draw-colours" role="group" aria-label="Couleurs" onKeyDown={escape}>
            <span className={cls('draw-pair', seen.swaps > 0 && `is-crossed-${seen.swaps % 2 ? 'a' : 'b'}`)}>
              {swatch('primary')}
              {swatch('secondary')}
            </span>
            <IconButton
              size="sm"
              icon="swap"
              label="Échanger les couleurs (X)"
              tip
              onClick={() => apply(swapColours)}
            />
            <IconButton
              size="sm"
              icon="defaultColours"
              label={bw ? 'Reprendre les couleurs d’avant (D)' : 'Noir et blanc (D)'}
              tip
              pressed={bw}
              onClick={() => apply(toggleBlackWhite)}
            />
          </Glass>
        }
      >
        {swatches && (
          <Swatches
            role={swatches}
            onPick={c => pick(swatches, c)}
            onAdvanced={() => close({ role: swatches, advanced: true })}
            onClose={() => close()}
          />
        )}
      </Popover>
      {open?.advanced && <AdvancedColour role={open.role} onClose={() => setOpen(null)} />}
    </>
  );
}
