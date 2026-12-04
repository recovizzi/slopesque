// The two colours at the bottom left (spec « Couleurs principale et secondaire »; refinement of 2026-12-04: a thin bar,
// the width of the buttons it holds): the primary (a shape's inside, the brush, the bucket), the secondary (an
// outline, a text), swap (X), black and white (D, a toggle that gives the colours before back: pressed while on). A
// click on a colour opens the picker above it: the chosen layers are recoloured by the same rule, the whole pick one
// step. TODO(M2, 2.15–2.16): the 16 quick colours, the last ones, the eyedropper, the advanced colour and its effects.
import { useRef, useState } from 'react';
import {
  blackWhiteOn,
  rememberColour,
  setColour,
  swapColours,
  toggleBlackWhite,
  type ColourRole,
  type DrawDocument,
} from '@slopesque/draw';
import { ColorPicker, Glass, IconButton, Popover, Pressable, cls, cssVars } from '../../../../design';
import { useEditor, useEditorStore } from '../store/context';
import { recolourChoice } from '../tools/ink-pick';

const NAMES: Record<ColourRole, { label: string; tip: string }> = {
  primary: { label: 'Couleur principale', tip: 'Principale : l’intérieur, le pinceau' },
  secondary: { label: 'Couleur secondaire', tip: 'Secondaire : le contour, le texte' },
};

export function ColourBar() {
  const store = useEditorStore();
  const palette = useEditor(s => s.history.present.palette);
  const [editing, setEditing] = useState<ColourRole | null>(null);
  const picked = useRef(false);
  const bw = blackWhiteOn(palette);
  const apply = (f: (doc: DrawDocument) => DrawDocument, gesture?: string) => {
    const s = store.getState();
    s.apply(f(s.history.present), { gesture });
  };
  const pick = (role: ColourRole, colour: string) => {
    picked.current = true;
    apply(doc => recolourChoice(store.getState(), setColour(doc, role, colour), role, colour), `colour:${role}`);
  };
  /** The picker closed: the colour chosen joins the recent ones, in the same step. */
  const close = () => {
    if (editing && picked.current) apply(doc => rememberColour(doc, doc.palette[editing]), `colour:${editing}`);
    picked.current = false;
    store.getState().endGesture();
    setEditing(null);
  };
  const swatch = (role: ColourRole) => (
    <Pressable
      className={cls('draw-swatch', role === 'secondary' && 'is-secondary', editing === role && 'is-editing')}
      style={cssVars({ 'draw-swatch': palette[role] })}
      aria-label={NAMES[role].label}
      aria-expanded={editing === role}
      data-tip={NAMES[role].tip}
      onClick={() => (editing === role ? close() : setEditing(role))}
    />
  );
  return (
    <Popover
      open={editing !== null}
      onClose={close}
      className="draw-colours-wrap"
      trigger={
        <Glass className="draw-colours" role="group" aria-label="Couleurs">
          {swatch('primary')}
          {swatch('secondary')}
          <IconButton size="sm" icon="swap" label="Échanger les couleurs (X)" tip onClick={() => apply(swapColours)} />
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
      {editing && (
        <Glass className="draw-picker" role="dialog" aria-label={NAMES[editing].label}>
          <ColorPicker
            value={palette[editing]}
            onChange={c => pick(editing, c)}
            alpha
            label={NAMES[editing].label}
            className="draw-picker-colours"
          />
        </Glass>
      )}
    </Popover>
  );
}
