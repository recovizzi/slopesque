// The pictures of the rich layers (add-book-app design.md § 5, D-13): at rest a rich layer is drawn by the picture
// its host makes of it (host.ts `RichPlugin.picture`), at the size of its box. A layer of the project whose picture is
// missing or was made from something else (its key, `RichPlugin.key`, no longer the layer's) gets a new one — after
// its writing, a conversion, a resize, its box fitted —, laid without a step of its own (`settle`): it belongs to the
// step that changed the layer. One request per layer and key at a time; a picture that comes back for a layer since
// changed again is dropped (the next one is on its way). The fitting's scale the host measured comes with it. Not while the layer is written: its box holds it.
import { useEffect } from 'react';
import { editRich, setRichPicture, type Id, type RichLayer } from '@slopesque/draw';
import type { RichPicture } from '../host';
import { useEditor, useEditorStore } from '../store/context';
import { rootDoc } from '../store/levels';
import type { EditorStore } from '../store/state';

/** The rich layers of the project whose picture is to be made, with the key it will be made from. */
function stale(store: EditorStore): { layer: RichLayer; key: string }[] {
  const s = store.getState();
  const rich = s.host.rich;
  if (!rich || !s.profile.rich) return [];
  return rootDoc(s).layers.flatMap(l => {
    if (l.kind !== 'rich' || l.id === s.writingRich?.id) return [];
    const key = rich.key(l);
    return l.picture && l.pictureKey === key ? [] : [{ layer: l, key }];
  });
}

/** Lays the picture made for `id` from `key`, when the layer is still that one. */
function lay(store: EditorStore, id: Id, key: string, picture: RichPicture) {
  const s = store.getState();
  const rich = s.host.rich;
  const doc = rootDoc(s);
  const l = doc.layers.find(x => x.id === id);
  if (!rich || l?.kind !== 'rich' || rich.key(l) !== key) return;
  const { scale } = picture;
  const fitted = scale !== undefined && l.fit.on ? editRich(doc, id, { fit: { on: true, scale } }) : doc;
  s.settle(
    setRichPicture(fitted, id, { id: picture.id, asset: picture.asset }, key),
    new Map([[picture.id, picture.blob]]),
  );
}

export function useRichPictures() {
  const store = useEditorStore();
  const on = useEditor(s => s.host.rich !== null && s.profile.rich !== null);
  useEffect(() => {
    if (!on) return;
    const asked = new Set<string>();
    let live = true;
    const ask = () => {
      for (const { layer, key } of stale(store)) {
        const k = `${layer.id}\u0000${key}`;
        const rich = store.getState().host.rich;
        if (asked.has(k) || !rich) continue;
        asked.add(k);
        rich
          .picture(layer, store.getState().blobs)
          .then(p => live && lay(store, layer.id, key, p))
          .catch(e => console.warn('A rich text’s picture was not made', e))
          .finally(() => asked.delete(k));
      }
    };
    ask();
    const off = store.subscribe((next, prev) => {
      if (rootDoc(next) !== rootDoc(prev) || next.writingRich !== prev.writingRich || next.host !== prev.host) ask();
    });
    return () => {
      live = false;
      off();
    };
  }, [store, on]);
}
