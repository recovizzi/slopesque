// One row of the layers panel (spec « Calques »): the handle that reorders it (drag, or ↑ / ↓ on it), its thumbnail
// with its kind's icon, its name and detail — a click chooses the layer, Maj or Ctrl + click adds it, a double click
// (or F2, or « Renommer ») makes the name a field: Entrée keeps it, Échap leaves it; a composition's opens it, its
// badge after the name (levels/CompRow.tsx) —, its eye, its lock, its « ⋯ » (a right click opens it too). In an
// animated project, the bar of its span under its name (anim/SpanBar.tsx).
import { useRef, type MouseEvent } from 'react';
import type { Layer } from '@slopesque/draw';
import { IconButton, Pressable, SortHandle, TextInput, cls } from '../../../../design';
import { hasSpanBar, SpanBar } from '../anim/SpanBar';
import { useFrameDoc, useEditor, useEditorStore } from '../store/context';
import { lockLayer, renameTo, showLayer, startRenaming } from './actions';
import { openComp } from '../levels/actions';
import { CompBadge } from '../levels/CompRow';
import { LayerThumb } from './LayerThumb';
import { chooseLayer, layerDetail } from './model';

function NameField({ layer }: { layer: Layer }) {
  const store = useEditorStore();
  const left = useRef(false);
  return (
    <TextInput
      className="draw-layer-field"
      autoFocus
      defaultValue={layer.name}
      aria-label="Nom du calque"
      onFocus={e => e.currentTarget.select()}
      onBlur={e => {
        if (left.current) store.getState().set({ renaming: null });
        else renameTo(store, layer.id, e.currentTarget.value);
      }}
      onKeyDown={e => {
        if (e.key !== 'Enter' && e.key !== 'Escape') return;
        e.preventDefault(); // Échap: the field only (not the panel, nor the chosen layers)
        left.current = e.key === 'Escape';
        e.currentTarget.blur();
      }}
    />
  );
}

export function LayerRow({ layer, handle }: { layer: Layer; handle: { 'data-sort-handle': number } }) {
  const store = useEditorStore();
  const doc = useFrameDoc();
  const on = useEditor(s => s.selection.includes(layer.id));
  const renaming = useEditor(s => s.renaming === layer.id);
  const menuOpen = useEditor(s => s.layerMenu === layer.id);
  const span = hasSpanBar(doc, layer);

  const choose = (e: MouseEvent) => {
    const s = store.getState();
    s.select(chooseLayer(s.selection, layer.id, e.shiftKey || e.ctrlKey || e.metaKey));
    s.set({ layerMenu: null });
  };
  /** The « ⋯ »: on the chosen layers when this row is one of them, else on this layer, chosen first. */
  const menu = (open: boolean) => {
    const s = store.getState();
    if (!s.selection.includes(layer.id)) s.select([layer.id]);
    s.set({ layerMenu: open ? layer.id : null });
  };

  return (
    <li
      className={cls(
        'draw-layer',
        on && 'is-on',
        layer.hidden && 'is-hidden',
        span && 'has-span',
        layer.kind === 'comp' && 'is-comp',
      )}
    >
      <SortHandle {...handle} label="Déplacer le calque" className="draw-layer-grip" />
      {renaming ? (
        <span className="draw-layer-pick">
          <LayerThumb layer={layer} />
          <NameField layer={layer} />
        </span>
      ) : (
        <Pressable
          className="draw-layer-pick"
          aria-pressed={on}
          onClick={choose}
          onDoubleClick={() => (layer.kind === 'comp' ? openComp(store, layer.id) : startRenaming(store, layer.id))}
          onContextMenu={e => {
            e.preventDefault();
            menu(true);
          }}
        >
          <LayerThumb layer={layer} />
          <span className="draw-layer-name">
            {layer.name}
            {!span && <small>{layerDetail(layer, doc)}</small>}
          </span>
        </Pressable>
      )}
      {!renaming && <CompBadge layer={layer} />}
      {!renaming && <SpanBar layer={layer} />}
      <IconButton
        size="sm"
        icon={layer.hidden ? 'eyeOff' : 'eye'}
        label={layer.hidden ? 'Afficher' : 'Masquer'}
        tip
        className={cls(!layer.hidden && 'draw-layer-quiet')}
        onClick={() => showLayer(store, layer.id, layer.hidden)}
      />
      <IconButton
        size="sm"
        icon={layer.locked ? 'lock' : 'unlock'}
        label={layer.locked ? 'Déverrouiller' : 'Verrouiller'}
        tip
        className={cls(!layer.locked && 'draw-layer-quiet')}
        onClick={() => lockLayer(store, layer.id, !layer.locked)}
      />
      <IconButton
        size="sm"
        icon="more"
        label="Actions du calque"
        tip
        aria-haspopup="menu"
        aria-expanded={menuOpen}
        onClick={() => menu(!menuOpen)}
      />
    </li>
  );
}
