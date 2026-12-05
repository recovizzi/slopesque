// The entries of a layer's « ⋯ » about the frames (anim/layer-frames.ts), in an animated project: the row « Visible :
// sur la sélection | sur toutes » (the layer's span set to the strip's selection, or cleared) and « Mixer dans
// l'animation (8 → 20) » on the scope's frames, offered again on the others (« Aussi sur », anim/reapply.ts) — each one
// step, the menu closed as it acts. Built on the level's view (an evolving layer mixed: each frame's state of it; a
// composition: flattened after a confirmation, levels/bake.ts).
import { addedStamps, type DrawDocument, type Id } from '@slopesque/draw';
import { MenuItem } from '../../../../design';
import { useDoc, useEditor, useEditorStore } from '../store/context';
import { frameMenu, mixInto, spanOff, spanOn } from './layer-frames';
import { MenuChoice } from './MenuChoice';
import { rememberReapply } from './reapply';
import { scopeFrames } from './scope';
import { levelDoc } from '../store/levels';
import { flattenComp } from '../levels/bake';

const VISIBLE = [
  { value: 'selection', label: 'sur la sélection' },
  { value: 'all', label: 'sur toutes' },
] as const;

export function LayerFrameItems({ ids, onDone }: { ids: readonly Id[]; onDone: () => void }) {
  const store = useEditorStore();
  const doc = useDoc();
  const profile = useEditor(s => s.profile);
  const frame = useEditor(s => s.frame);
  const frameKeys = useEditor(s => s.frameKeys);
  const scope = useEditor(s => s.scope);
  const frames = scopeFrames(doc, scope, frame, frameKeys);
  const selection = scopeFrames(doc, 'selection', frame, frameKeys);
  const m = frameMenu(doc, ids, profile, { frames, selection });
  if (!m) return null;
  const run = (f: (d: DrawDocument) => DrawDocument, then?: (from: DrawDocument, to: DrawDocument) => void) => {
    onDone();
    const s = store.getState();
    const from = levelDoc(s);
    const to = f(from);
    if (s.apply(to, { on: 'level' })) then?.(from, to);
  };
  const comp = ids.length === 1 && doc.layers.find(l => l.id === ids[0])?.kind === 'comp';
  const mix = () => {
    if (comp) {
      onDone();
      return void flattenComp(store, ids[0], frames);
    }
    run(
      d => mixInto(d, ids, frames),
      (from, to) => {
        const added = addedStamps(from, to)[0];
        if (added) rememberReapply(store, { kind: 'stamp', ...added, frames });
      },
    );
  };
  return (
    <>
      <MenuChoice
        label="Visible"
        options={VISIBLE.map(o => (o.value === 'selection' ? { ...o, title: `Images ${m.visible.selection}` } : o))}
        value={m.visible.now}
        onChange={v => run(d => (v === 'all' ? spanOff(d, ids) : spanOn(d, ids, selection)))}
      />
      <MenuItem icon="mix" disabled={!!m.mixReason} tip={m.mixReason ?? undefined} onClick={mix}>
        {m.mix}
      </MenuItem>
    </>
  );
}
