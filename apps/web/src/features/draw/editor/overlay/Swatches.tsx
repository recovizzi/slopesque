// A colour's swatches (spec « Couleurs principale et secondaire »), opened from its square, above the bar: the 2D
// picker (ColorPicker: the square, the hue, the code; the opacity is the advanced colour's), the 16 quick colours, the
// 8 last ones, « Aucune » (a crossed checkerboard, left of the eyedropper), the eyedropper (the Pipette tool, told which colour it takes: its `role` option) and the advanced
// colour. Its owner (ColourBar) applies what is picked.
import { inkColour, opaqueHex, QUICK_SWATCHES, type ColourRole, type Paint, type Rgba } from '@slopesque/draw';
import { ColorPicker, Glass, IconButton, Pressable, cls, cssVars } from '../../../../design';
import { useEditor, useEditorStore } from '../store/context';
import type { EyedropperOptions } from '../tools/eyedropper';
import { toolById, toolsFor } from '../tools/registry';
import { COLOUR_NAMES } from './colour-names';
import { frameDoc } from '../store/levels';

export interface SwatchesProps {
  role: ColourRole;
  onPick: (colour: Paint) => void;
  onAdvanced: () => void;
  onClose: () => void;
}

function Chips({ colours, current, onPick }: { colours: readonly Rgba[]; current: Paint; onPick: (c: Rgba) => void }) {
  return (
    <div className="draw-chips">
      {colours.map(c => (
        <Pressable
          key={c}
          className={cls('draw-chip', c === current && 'is-current')}
          style={cssVars({ 'draw-chip': c })}
          aria-label={opaqueHex(c)}
          aria-pressed={c === current}
          onClick={() => onPick(c)}
        />
      ))}
    </div>
  );
}

export function Swatches({ role, onPick, onAdvanced, onClose }: SwatchesProps) {
  const store = useEditorStore();
  const palette = useEditor(s => frameDoc(s).palette);
  const eyedropper = useEditor(s => toolById('eyedropper', toolsFor(s.profile)) !== undefined);
  const current = palette[role];
  const takeFromCanvas = () => {
    const s = store.getState();
    s.setOptions('eyedropper', { role } satisfies EyedropperOptions);
    s.setTool('eyedropper');
    onClose();
  };
  return (
    <Glass className="draw-swatches" role="dialog" aria-label={COLOUR_NAMES[role].label}>
      <div className="draw-swatches-head">
        <b>{COLOUR_NAMES[role].short}</b>
        <Pressable
          className={cls('draw-none', current === null && 'is-current')}
          aria-label="Aucune (transparente)"
          aria-pressed={current === null}
          data-tip="Aucune : pas de peinture"
          onClick={() => onPick(null)}
        />
        {eyedropper && <IconButton size="sm" icon="eyedropper" label="Pipette (I)" tip onClick={takeFromCanvas} />}
        <IconButton size="sm" icon="colours" label="Couleur avancée" tip onClick={onAdvanced} />
      </div>
      <ColorPicker
        value={inkColour(palette, role)}
        onChange={onPick}
        label={COLOUR_NAMES[role].label}
        className="draw-swatches-picker"
      />
      <Chips colours={QUICK_SWATCHES} current={current} onPick={onPick} />
      {palette.recent.length > 0 && (
        <>
          <span className="draw-swatches-label">Dernières</span>
          <Chips colours={palette.recent} current={current} onPick={onPick} />
        </>
      )}
    </Glass>
  );
}
