// The pastille of an edit refused between two steps (spec « Évolution : modifier entre deux étapes »): an evolving
// layer changed on a frame that is not one of its steps, otherwise than by moving, resizing or turning it, is shown
// as it was (the funnel's refusal `between`) and this says why — « Image intermédiaire — modifiez le Début ou la Fin »
// — with two buttons taking the playhead to the step before and the one after (« ◆ Début », « Fin ◆ »; only the one
// there is before the first step or after the last). Over the bottom of the board; gone when the frame changes.
import { passageAt, stepIndices, type DrawDocument, type Id, type Layer } from '@slopesque/draw';
import { useEffect } from 'react';
import { Button, Glass, IconButton } from '../../../../design';
import { refusalLabel } from '../overlay/refusals';
import { useLevelDoc, useEditor, useEditorStore } from '../store/context';
import { frameIndexOf } from '../store/levels';
import { stepWord } from './model';
import { goToStep } from './start';

/** The steps around the frame of the evolving layer the refusal is about (the chosen one that evolves). */
export function stepsAround(view: DrawDocument, selection: readonly Id[], index: number | null) {
  const layer = view.layers.find((l): l is Layer => selection.includes(l.id) && !!l.motion);
  const p = layer && index !== null ? passageAt(view, layer, index) : null;
  if (!layer || !p || index === null) return null;
  const at = stepIndices(view, layer);
  const n = at.length;
  const before = index > at[p.k] ? (index > at[n - 1] ? n - 1 : p.k) : -1;
  const after = index < at[n - 1] ? (index < at[0] ? 0 : p.k + 1) : -1;
  return { layer: layer.id, n, before, after };
}

export function BetweenChip() {
  const store = useEditorStore();
  const view = useLevelDoc();
  const notice = useEditor(s => s.notice);
  const index = useEditor(frameIndexOf);
  const selection = useEditor(s => s.selection);
  // another frame: the pastille goes
  useEffect(
    () =>
      store.subscribe((s, prev) => {
        if (s.frame !== prev.frame && s.notice?.refusal.kind === 'between') s.set({ notice: null });
      }),
    [store],
  );
  if (notice?.refusal.kind !== 'between') return null;
  const around = stepsAround(view, selection, index);
  const close = () => store.getState().set({ notice: null });
  return (
    <div className="draw-between-place">
      <Glass className="draw-between" role="status">
        <span>{refusalLabel(notice.refusal)}</span>
        {around && around.before >= 0 && (
          <Button size="sm" tone="glass" onClick={() => goToStep(store, around.layer, around.before)}>
            ◆ {stepWord(around.before, around.n)}
          </Button>
        )}
        {around && around.after >= 0 && (
          <Button size="sm" tone="glass" onClick={() => goToStep(store, around.layer, around.after)}>
            {stepWord(around.after, around.n)} ◆
          </Button>
        )}
        <IconButton icon="close" size="sm" label="Fermer" onClick={close} />
      </Glass>
    </div>
  );
}
