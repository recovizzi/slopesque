// The layers against the right edge (spec « Calques »; a first version — the full panel, reordering, renaming, the
// « ⋯ » of a layer, are M2, 2.17): one row per layer, the top one first — its kind, its name and detail, its eye, its
// lock —; a click chooses it, Maj + click adds it. In a narrow or low panel, a pill « Calques 7/10 » opens it.
import { useRef, useState } from 'react';
import { setHidden, setLocked, type Layer } from '@slopesque/draw';
import { Button, Glass, Icon, IconButton, Pressable, ScrollArea, cls, useDismiss } from '../../../../design';
import { useDoc, useEditor, useEditorStore } from '../store/context';
import { chooseLayer, KIND_ICONS, layerCount, layerDetail } from './model';

function LayerRow({ layer, on }: { layer: Layer; on: boolean }) {
  const store = useEditorStore();
  const doc = useDoc();
  const apply = (f: typeof setHidden, v: boolean) => store.getState().apply(f(doc, layer.id, v));
  return (
    <li className={cls('draw-layer', on && 'is-on', layer.hidden && 'is-hidden')}>
      <Pressable
        className="draw-layer-pick"
        aria-pressed={on}
        onClick={e => {
          const s = store.getState();
          s.select(chooseLayer(s.selection, layer.id, e.shiftKey));
        }}
      >
        <span className="draw-layer-kind">
          <Icon name={KIND_ICONS[layer.kind]} />
        </span>
        <span className="draw-layer-name">
          {layer.name}
          <small>{layerDetail(layer, doc)}</small>
        </span>
      </Pressable>
      <IconButton
        size="sm"
        icon={layer.hidden ? 'eyeOff' : 'eye'}
        label={layer.hidden ? 'Afficher' : 'Masquer'}
        tip
        className={cls(!layer.hidden && 'draw-layer-quiet')}
        onClick={() => apply(setHidden, !layer.hidden)}
      />
      <IconButton
        size="sm"
        icon={layer.locked ? 'lock' : 'unlock'}
        label={layer.locked ? 'Déverrouiller' : 'Verrouiller'}
        tip
        className={cls(!layer.locked && 'draw-layer-quiet')}
        onClick={() => apply(setLocked, !layer.locked)}
      />
    </li>
  );
}

function Panel() {
  const doc = useDoc();
  const selection = useEditor(s => s.selection);
  const limit = useEditor(s => s.profile.limits.layers);
  const count = layerCount(doc, limit);
  return (
    <Glass className="draw-layers" role="region" aria-label="Calques">
      <div className="draw-layers-head">
        <Icon name="layers" />
        Calques
        <span className={cls('draw-count', count.full && 'is-full')}>{count.text}</span>
      </div>
      <ScrollArea as="ul" className="draw-layers-scroll" viewClassName="draw-layers-list">
        {[...doc.layers].reverse().map(l => (
          <LayerRow key={l.id} layer={l} on={selection.includes(l.id)} />
        ))}
      </ScrollArea>
    </Glass>
  );
}

export function LayersPanel({ folded }: { folded: boolean }) {
  const doc = useDoc();
  const limit = useEditor(s => s.profile.limits.layers);
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  useDismiss(box, () => setOpen(false), folded && open);
  if (!folded) return <Panel />;
  return (
    <div ref={box} className={cls('draw-layers-fold', open && 'is-open')}>
      {open && <Panel />}
      <Button tone="glass" variant="ghost" icon="layers" aria-expanded={open} onClick={() => setOpen(!open)}>
        Calques {layerCount(doc, limit).text}
      </Button>
    </div>
  );
}
