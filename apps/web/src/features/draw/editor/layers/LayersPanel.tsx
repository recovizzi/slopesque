// The layers against the right edge (spec « Calques », « Éditeur dans un panneau étroit ou bas »; the mockup's `mix`,
// `limit` and `layers-drawer` scenes): one row per layer, the top one first (LayerRow), reordered by their handles
// (the library's `useSortable`: drag, or ↑ / ↓ on a handle), the count « 7/10 » (in the warning colour when full),
// the « ⋯ » of a layer beside the panel (LayerMenu). Its title's chevron folds it on its title (« Calques 7/10 »; spec
// « Calques : replier le panneau »), the store's `layersFolded`, told to the host (`onFold`) that keeps it; it shows
// unfolded the time of a renaming or of a layer's « ⋯ ». Narrow or low, the panel is a pill « Calques 7/10 » that
// opens it as a drawer (its own « Fermer »; Échap or a click outside close the « ⋯ » first, then the drawer).
import { useRef, type ReactNode } from 'react';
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

/** The title's chevron: down while unfolded (folds it), right while folded (unfolds it). */
function FoldButton({ folded, onFold }: { folded: boolean; onFold?(folded: boolean): void }) {
  const store = useEditorStore();
  const label = folded ? 'Déplier les calques' : 'Replier les calques';
  return (
    <IconButton
      size="sm"
      icon={folded ? 'chevronRight' : 'chevronDown'}
      label={label}
      tip
      aria-expanded={!folded}
      className="draw-layers-fold"
      onClick={() => {
        store.getState().set({ layersFolded: !folded, layerMenu: null });
        onFold?.(!folded);
      }}
    />
  );
}

function Head({ onClose, fold }: { onClose: (() => void) | null; fold: ReactNode }) {
  return (
    <div className="draw-layers-head">
      <Icon name="layers" />
      Calques
      <Count />
      {fold}
      {onClose && (
        <IconButton size="sm" icon="close" label="Fermer" tip className="draw-layers-close" onClick={onClose} />
      )}
    </div>
  );
}

function Panel({ onClose, fold }: { onClose: (() => void) | null; fold: ReactNode }) {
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
      <Head onClose={onClose} fold={fold} />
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

/** `pill`: narrow or low, the panel is a pill opening a drawer; `onFold`: the host told of a fold or an unfold. */
export function LayersPanel({ pill, onFold }: { pill: boolean; onFold?(folded: boolean): void }) {
  const store = useEditorStore();
  const open = useEditor(s => s.layersOpen);
  const menu = useEditor(s => s.layerMenu);
  // folded on its title (wide only), but unfolded the time of a renaming or of a layer's « ⋯ »
  const kept = useEditor(s => s.layersFolded);
  const renaming = useEditor(s => s.renaming !== null);
  const titled = !pill && kept && !renaming && menu === null;
  const known = useEditor(s => frameDoc(s).layers.some(l => l.id === s.layerMenu));
  const box = useRef<HTMLDivElement>(null);
  const shown = !pill || open;
  const closeDrawer = () => store.getState().set({ layerMenu: null, layersOpen: false, renaming: null });
  // Échap or a click outside: the « ⋯ » first, then the drawer
  const dismiss = () => (store.getState().layerMenu ? store.getState().set({ layerMenu: null }) : closeDrawer());
  useDismiss(box, dismiss, (pill && open) || menu !== null);
  return (
    <div ref={box} className={cls('draw-layerbox', pill && 'is-folded', pill && open && 'is-open')}>
      {titled && (
        <Glass className="draw-layers is-titled" role="region" aria-label="Calques">
          <Head onClose={null} fold={<FoldButton folded onFold={onFold} />} />
        </Glass>
      )}
      {shown && !titled && (
        <Panel onClose={pill ? closeDrawer : null} fold={pill ? null : <FoldButton folded={false} onFold={onFold} />} />
      )}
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
