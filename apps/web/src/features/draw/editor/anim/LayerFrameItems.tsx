// The entries of a layer's « ⋯ » about the frames (anim/layer-frames.ts), in an animated project: « Visible sur la
// sélection (8 → 20) », « Visible sur toutes les images » when it has a span, « Mixer dans l'animation (8 → 20) » and
// « Mixer dans toutes les images » — each one step, the menu closed as it acts.
import type { Id } from '@slopesque/draw';
import { MenuItem } from '../../../../design';
import { useDoc, useEditor, useEditorStore } from '../store/context';
import { frameMenu, mixInto, spanOff, spanOn } from './layer-frames';
import { selectedFrames } from './selection';

export function LayerFrameItems({ ids, onDone }: { ids: readonly Id[]; onDone: () => void }) {
  const store = useEditorStore();
  const doc = useDoc();
  const profile = useEditor(s => s.profile);
  const frame = useEditor(s => s.frame);
  const frameKeys = useEditor(s => s.frameKeys);
  const frames = selectedFrames(doc, { frame, frameKeys });
  const m = frameMenu(doc, ids, profile, frames);
  if (!m) return null;
  const all = (doc.timeline?.frames ?? []).map(f => f.id);
  const run = (f: (d: typeof doc) => typeof doc) => () => {
    onDone();
    const s = store.getState();
    s.apply(f(s.history.present.doc));
  };
  return (
    <>
      <MenuItem icon="film" onClick={run(d => spanOn(d, ids, frames))}>
        {m.span}
      </MenuItem>
      {m.clear && (
        <MenuItem icon="eye" onClick={run(d => spanOff(d, ids))}>
          Visible sur toutes les images
        </MenuItem>
      )}
      {m.mix && (
        <MenuItem
          icon="mix"
          disabled={!!m.mixReason}
          tip={m.mixReason ?? undefined}
          onClick={run(d => mixInto(d, ids, frames))}
        >
          {m.mix}
        </MenuItem>
      )}
      <MenuItem
        icon="mix"
        disabled={!!m.mixReason}
        tip={m.mixReason ?? undefined}
        onClick={run(d => mixInto(d, ids, all))}
      >
        Mixer dans toutes les images
      </MenuItem>
    </>
  );
}
