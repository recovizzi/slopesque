// « Déplacer toute l'évolution » (motion/whole.ts): its entry in the « ⋯ » of a layer, section « Animation », when a
// chosen layer evolves (greyed « Calque verrouillé »), and, while it is on, Sélection's options bar saying « Toute
// l'évolution » with a ✕ that ends it.
import type { Id } from '@slopesque/draw';
import { Badge, IconButton, MenuItem } from '../../../../design';
import { useFrameDoc, useEditor, useEditorStore } from '../store/context';
import { endWholeMotion, startWholeMotion, wholeMotionEntry } from './whole';

export function WholeMotionItem({ ids, onDone }: { ids: readonly Id[]; onDone: () => void }) {
  const store = useEditorStore();
  const doc = useFrameDoc();
  const profile = useEditor(s => s.profile);
  const entry = wholeMotionEntry(doc, ids, profile);
  if (!entry) return null;
  return (
    <MenuItem
      icon="grip"
      disabled={!!entry.reason}
      tip={entry.reason ?? undefined}
      onClick={() => {
        onDone();
        startWholeMotion(store, ids);
      }}
    >
      Déplacer toute l’évolution
    </MenuItem>
  );
}

/** « Toute l'évolution ✕ » in Sélection's options bar while the next gesture goes to the whole evolution. */
export function WholeMotionChip() {
  const store = useEditorStore();
  const on = useEditor(s => s.wholeMotion);
  if (!on) return null;
  return (
    <>
      <Badge icon="grip">Toute l’évolution</Badge>
      <IconButton
        size="sm"
        icon="close"
        label="Ne plus déplacer toute l’évolution (Échap)"
        tip
        onClick={() => endWholeMotion(store)}
      />
    </>
  );
}
