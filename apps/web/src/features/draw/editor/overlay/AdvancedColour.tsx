// The advanced colour (spec « Couleur avancée et effets »), opened by a double click on a colour (or the swatches'
// button): the picker with the opacity (the code with its two digits of opacity), a preview on the checkerboard that
// follows the settings (the glass blurs the checkerboard behind the sample, the grain is the engine's: GrainSample),
// and the effects of the chosen layers (EffectsPanel), started from their own — an effect stays adjustable on its
// layer. « Appliquer » makes one step: the colour, the chosen layers recoloured by the rule, their effects.
import { useState } from 'react';
import { colourParts, inkColour, takesEffect, type ColourRole, type EffectKind } from '@slopesque/draw';
import { Button, ColorPicker, Modal, ModalButtons, cssVars } from '../../../../design';
import { useEditor, useEditorStore } from '../store/context';
import { COLOUR_NAMES } from './colour-names';
import { applyAdvanced, draftOf, previewLook } from './colour-ops';
import { EffectsPanel } from './EffectsPanel';
import { GrainSample } from './GrainSample';
import { frameDoc } from '../store/levels';

export function AdvancedColour({ role, onClose }: { role: ColourRole; onClose: () => void }) {
  const store = useEditorStore();
  const palette = useEditor(s => frameDoc(s).palette);
  const kinds = useEditor(s => s.profile.effects);
  // the chosen layers as the window opens (it covers the canvas: they stay chosen while it is open)
  const [chosen] = useState(() => {
    const s = store.getState();
    return frameDoc(s).layers.filter(l => s.selection.includes(l.id) && !l.locked);
  });
  const [colour, setColour] = useState(inkColour(palette, role)); // « Aucune » opens with the ink it stands in for
  const [draft, setDraft] = useState(() => draftOf(chosen, palette));
  const look = previewLook(palette, role, colour, draft);
  const can = (kind: EffectKind) => chosen.some(l => takesEffect(l, kind));
  const ok = () => {
    const s = store.getState();
    s.apply(applyAdvanced(frameDoc(s), s, role, colour, draft, kinds));
    onClose();
  };
  return (
    <Modal
      title={COLOUR_NAMES[role].label}
      onClose={onClose}
      size="lg"
      closeButton
      tone="glass"
      className="draw-advanced"
    >
      <div className="draw-advanced-grid">
        <div className="draw-advanced-colour">
          <ColorPicker
            value={colour}
            onChange={setColour}
            alpha
            label={COLOUR_NAMES[role].label}
            className="draw-advanced-picker"
          />
          <div className="draw-advanced-preview" role="img" aria-label="Aperçu">
            <span
              style={cssVars({
                'draw-sample': look.fill,
                'draw-sample-filter': look.filter,
                'draw-sample-backdrop': look.backdrop,
              })}
            >
              {look.grain && (
                <GrainSample amount={look.grain.amount} size={look.grain.size} alpha={colourParts(colour).a} />
              )}
            </span>
          </div>
        </div>
        {kinds.length > 0 && (
          <EffectsPanel kinds={kinds} draft={draft} onDraft={setDraft} can={can} none={!chosen.length} />
        )}
      </div>
      <ModalButtons>
        <Button variant="ghost" onClick={onClose}>
          Annuler
        </Button>
        <Button onClick={ok}>Appliquer</Button>
      </ModalButtons>
    </Modal>
  );
}
