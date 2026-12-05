// The editor's canvas: an engine made by the Fabric kit when the editor mounts (a new one at each mount: StrictMode
// mounts twice, the first one released at once), given the theme read from the tokens (again when the theme
// changes), the free area to centre the board in, the snapper; then kept in line with the store — the document shown
// (`show`), the chosen layers — while its events become the store's: a gesture's transforms an operation, a click a
// selection, the view's zoom. After each step (an operation, an undo, a redo), the host's `onChange`, with the undo
// steps it may keep.
import { useEffect, useEffectEvent, type RefObject } from 'react';
import { applyNodeEdit } from './engine/nodes';
import { readTheme } from './engine/theme';
import type { FabricKit } from './fabric';
import { setTransforms, snapperOf } from './snapping';
import { useEditorStore } from './store/context';
import { blobsOf, keptPast, type EditorStoreState } from './store/store';
import type { DrawEditorProps } from './types';

export interface CanvasParts {
  /** Where the engine puts its canvases. */
  stage: RefObject<HTMLDivElement | null>;
  /** The free area between the overlay's bars (editor.css). */
  free: RefObject<HTMLDivElement | null>;
  /** A hidden element of the editor, to read the theme's colours. */
  probe: RefObject<HTMLSpanElement | null>;
}

export function useCanvas(kit: FabricKit, parts: CanvasParts, onChange: DrawEditorProps['onChange']) {
  const store = useEditorStore();
  const changed = useEffectEvent((s: EditorStoreState) => {
    const doc = s.history.present.doc;
    const past = keptPast(s.history, s.profile);
    onChange(doc, blobsOf(doc, s.blobs, past), past);
  });
  const { stage, free, probe } = parts;

  useEffect(() => {
    const host = stage.current;
    const frame = free.current;
    const colours = probe.current;
    if (!host || !frame || !colours) return;
    const engine = kit.engine();
    engine.mount(host, readTheme(colours));
    engine.snapper(snapperOf(store));
    const off = engine.on({
      transformed: changes => {
        const s = store.getState();
        s.apply(setTransforms(s.history.present.doc, changes));
      },
      selection: ids => store.getState().select(ids),
      view: v => store.getState().set({ zoom: v.zoom }),
      nodeChosen: node => store.getState().set({ node }),
      nodeEdited: e => store.getState().apply(applyNodeEdit(store.getState().history.present.doc, e)),
    });
    // the free area, in the host's px
    const place = () => {
      const h = host.getBoundingClientRect();
      const r = frame.getBoundingClientRect();
      engine.view.setFrame({ x: r.left - h.left, y: r.top - h.top, w: r.width, h: r.height });
    };
    const resized = new ResizeObserver(place);
    resized.observe(frame);
    // the theme: light, dark, or the system's
    const themed = () => engine.theme(readTheme(colours));
    const scheme = matchMedia('(prefers-color-scheme: dark)');
    scheme.addEventListener('change', themed);
    const attributes = new MutationObserver(themed);
    attributes.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    // … and the glass's tone (the editor's root), which its colours may follow
    const glass = colours.closest('[data-glass]');
    if (glass) attributes.observe(glass, { attributes: true, attributeFilter: ['data-glass'] });

    let s = store.getState();
    engine.show(s.history.present.doc, s.blobs, s.frame);
    engine.select(s.selection);
    place();
    const unsubscribe = store.subscribe(next => {
      const prev = s;
      s = next;
      if (
        next.history.present.doc !== prev.history.present.doc ||
        next.blobs !== prev.blobs ||
        next.frame !== prev.frame
      )
        engine.show(next.history.present.doc, next.blobs, next.frame);
      if (next.selection !== prev.selection) engine.select(next.selection);
      if (next.node !== prev.node) engine.chooseNode(next.node);
    });
    store.getState().set({ engine });
    return () => {
      unsubscribe();
      off();
      resized.disconnect();
      attributes.disconnect();
      scheme.removeEventListener('change', themed);
      store.getState().set({ engine: null });
      void engine.dispose();
    };
  }, [kit, store, stage, free, probe]);

  useEffect(
    () =>
      store.subscribe((next, prev) => {
        if (next.history.present.doc !== prev.history.present.doc) changed(next);
      }),
    [store],
  );
}
