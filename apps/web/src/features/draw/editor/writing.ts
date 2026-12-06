// The end of a text's writing on the canvas (spec « Texte et polices »; « quitter un texte » is one step of the
// history): the engine reports the layer as written (`written`), the editor makes it ONE operation — a new text added
// (the layer limit's message when it no longer fits), a text written again in its new place, an emptied one removed;
// a new text left empty gives nothing —, the text then chosen unless a click on the canvas ended the writing; and it
// gives the focus back to the editor if the writing took it away (Échap, a click beside it: the textarea is gone).
import { useEffect, type RefObject } from 'react';
import { addLayer, editText, removeLayers, TEXT_MAX } from '@slopesque/draw';
import type { Written } from './engine/types';
import { useEditor } from './store/context';
import type { EditorStore } from './store/store';
import { frameDoc } from './store/levels';

/** The operation a writing ends with; true when the document changed (or was asked to). */
export function commitWritten(store: EditorStore, w: Written): boolean {
  const s = store.getState();
  const doc = frameDoc(s);
  const { layer } = w;
  const empty = !layer.text.trim();
  const select = w.chosen ? [layer.id] : undefined;
  if (w.created) {
    if (empty) return false;
    const added = { ...layer, text: layer.text.slice(0, TEXT_MAX) };
    return s.apply(addLayer(doc, added, s.profile), { select, adding: 'text', onScope: true });
  }
  if (empty) return s.apply(removeLayers(doc, [layer.id]));
  return s.apply(editText(doc, layer.id, { text: layer.text }, layer.t), { select });
}

/** Commits each writing of this editor's engine, and brings the focus back to `root` when nothing holds it. */
export function useWriting(store: EditorStore, root: RefObject<HTMLElement | null>) {
  const engine = useEditor(s => s.engine);
  useEffect(
    () =>
      engine?.on({
        written: w => {
          commitWritten(store, w);
          const active = document.activeElement;
          if (!active || active === document.body) root.current?.focus({ preventScroll: true });
        },
      }),
    [engine, store, root],
  );
}
