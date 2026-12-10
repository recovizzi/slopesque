// « Supprimer l'étape » and « Retirer l'évolution » in the « Animation » section of a layer's « ⋯ » (spec « Évolution :
// le menu du calque »), for the chosen layers when one of them evolves: the step each has on the current frame, the
// evolution of each (it keeps the state of the current frame), greyed with its reason in the tooltip. Only with a
// profile whose animation has evolutions.
import type { Id } from '@slopesque/draw';
import { MenuItem } from '../../../../design';
import { useEditor, useEditorStore, useLevelDoc } from '../store/context';
import { frameIndexOf } from '../store/levels';
import { removeEntry, removeSteps, stopEntry, stopEvolutions } from './menu';

export function MotionMenuItems({ ids, onDone }: { ids: readonly Id[]; onDone: () => void }) {
  const store = useEditorStore();
  const view = useLevelDoc();
  const index = useEditor(frameIndexOf);
  const evolves = useEditor(s => !!s.profile.animation?.evolution);
  const remove = evolves ? removeEntry(view, ids, index) : null;
  const stop = evolves ? stopEntry(view, ids) : null;
  if (!remove || !stop) return null;
  return (
    <>
      <MenuItem
        icon="minus"
        disabled={!!remove.reason}
        tip={remove.reason ?? undefined}
        onClick={() => {
          onDone();
          removeSteps(store, ids);
        }}
      >
        Supprimer l’étape
      </MenuItem>
      <MenuItem
        icon="close"
        disabled={!!stop.reason}
        tip={stop.reason ?? 'Le calque garde l’état de cette image'}
        onClick={() => {
          onDone();
          stopEvolutions(store, ids);
        }}
      >
        Retirer l’évolution
      </MenuItem>
    </>
  );
}
