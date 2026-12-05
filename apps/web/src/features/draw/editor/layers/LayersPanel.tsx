// The layers against the right edge (spec « Calques », « Éditeur dans un panneau étroit ou bas »; the mockup's `mix`,
// `limit` and `layers-drawer` scenes): one row per layer, the top one first (LayerRow), reordered by their handles
// (the library's `useSortable`: drag, or ↑ / ↓ on a handle), the count « 7/10 » (in the warning colour when full),
// the « ⋯ » of a layer beside the panel (LayerMenu). Narrow or low, the panel is a pill « Calques 7/10 » that opens it
// as a drawer (its own « Fermer »; Échap or a click outside close the « ⋯ » first, then the drawer).
import { useRef } from 'react';
import { Button, Glass, Icon, IconButton, ScrollArea, cls, useDismiss, useSortable } from '../../../../design';
import { useFrameDoc, useEditor, useEditorStore } from '../store/context';
import { moveTo } from './actions';
import { LayerMenu } from './LayerMenu';
import { LayerRow } from './LayerRow';
import { layerCount } from './model';
import { frameDoc } from '../store/levels';

function Count() {
  const doc = useFrameDoc();
  const limit = useEditor(s => s.profile.limits.layers);
  const count = layerCount(doc, limit);
  return <span className={cls('draw-count', count.full && 'is-full')}>{count.text}</span>;
}

function Panel({ onClose }: { onClose: (() => void) | null }) {
  const store = useEditorStore();
  const doc = useFrameDoc();
  const rows = [...doc.layers].reverse();
  const n = rows.length;
  const { attach, handleProps, live } = useSortable({
    count: n,
    onMove: (from, to) => moveTo(store, rows[from].id, n - 1 - to),
    describe: (to, count) => `Calque ${to + 1} sur ${count}`,
    onGrab: () => store.getState().set({ layerMenu: null }),
  });
  return (
    <Glass className="draw-layers" role="region" aria-label="Calques">
      <div className="draw-layers-head">
        <Icon name="layers" />
        Calques
        <Count />
        {onClose && (
          <IconButton size="sm" icon="close" label="Fermer" tip className="draw-layers-close" onClick={onClose} />
        )}
      </div>
      <ScrollArea className="draw-layers-scroll" measureOn={n}>
        <ol className="draw-layers-list" ref={attach}>
          {rows.map((l, i) => (
            <LayerRow key={l.id} layer={l} handle={handleProps(i)} />
          ))}
        </ol>
        {live}
      </ScrollArea>
    </Glass>
  );
}

export function LayersPanel({ folded }: { folded: boolean }) {
  const store = useEditorStore();
  const open = useEditor(s => s.layersOpen);
  const menu = useEditor(s => s.layerMenu);
  const known = useEditor(s => frameDoc(s).layers.some(l => l.id === s.layerMenu));
  const box = useRef<HTMLDivElement>(null);
  const shown = !folded || open;
  const fold = () => store.getState().set({ layerMenu: null, layersOpen: false, renaming: null });
  // Échap or a click outside: the « ⋯ » first, then the drawer
  const dismiss = () => (store.getState().layerMenu ? store.getState().set({ layerMenu: null }) : fold());
  useDismiss(box, dismiss, (folded && open) || menu !== null);
  return (
    <div ref={box} className={cls('draw-layerbox', folded && 'is-folded', folded && open && 'is-open')}>
      {shown && <Panel onClose={folded ? fold : null} />}
      {shown && menu && known && <LayerMenu key={menu} row={menu} />}
      {!shown && (
        <Button
          tone="glass"
          variant="ghost"
          icon="layers"
          className="draw-layers-pill"
          aria-expanded={false}
          onClick={() => store.getState().set({ layersOpen: true })}
        >
          Calques <Count />
        </Button>
      )}
    </div>
  );
}
