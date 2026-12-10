// The evolution's parts of the overlay (openspec add-draw-motion, design.md § 11): the banner above the board, the
// pastille of an edit refused between two steps, the windows « Faire évoluer », « Ajouter des images » and « Enchaîner
// une évolution », and — on a step of the chosen evolving layer, the animation not playing — its way on the canvas (the
// engine's `motion` preview channel: the other step's ghost at 30 %, the trajectory, the rotation's arc, the board's
// border).
import { useEffect } from 'react';
import { showPreview } from '../engine/channels';
import { currentMeasure } from '../fonts/measure';
import { useEditor, useEditorStore } from '../store/context';
import { frameIndexOf, levelDoc } from '../store/levels';
import type { EditorStoreState } from '../store/state';
import { AddFramesWindow } from './AddFramesWindow';
import { Banner } from './Banner';
import { BetweenChip } from './BetweenChip';
import { ChainWindow } from './ChainWindow';
import { EvolveWindow } from './EvolveWindow';
import { evolutionOf, stepPreview } from './model';

/** The `motion` preview of a state: on a step of the chosen evolving layer, its way and the other step's ghost. */
function stepPreviewOf(s: EditorStoreState) {
  const view = levelDoc(s);
  const evo = s.playing ? null : evolutionOf(view, frameIndexOf(s), s.selection, s.profile);
  const p = evo && stepPreview(view, evo, currentMeasure());
  return p ? { layers: [p.ghost], motion: p.motion } : null;
}

/** Keeps the engine's `motion` preview in line with the store. */
function useStepPreview() {
  const store = useEditorStore();
  const engine = useEditor(s => s.engine);
  useEffect(() => {
    if (!engine) return;
    showPreview(engine, 'motion', stepPreviewOf(store.getState()));
    const off = store.subscribe((s, prev) => {
      if (
        levelDoc(s) !== levelDoc(prev) ||
        s.frame !== prev.frame ||
        s.selection !== prev.selection ||
        s.playing !== prev.playing
      )
        showPreview(engine, 'motion', stepPreviewOf(s));
    });
    return () => {
      off();
      showPreview(engine, 'motion', null);
    };
  }, [engine, store]);
}

export function MotionParts({ compact }: { compact: boolean }) {
  useStepPreview();
  return (
    <>
      <Banner compact={compact} />
      <BetweenChip />
      <EvolveWindow />
      <AddFramesWindow />
      <ChainWindow />
    </>
  );
}
