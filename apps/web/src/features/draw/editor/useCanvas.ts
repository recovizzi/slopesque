// The editor's canvas: an engine made by the Fabric kit when the editor mounts (a new one at each mount: StrictMode
// mounts twice, the first one released at once), given the theme read from the tokens (again when the theme
// changes), the free area to centre the board in, the snapper; then kept in line with the store — the document shown
// (`show`: the open level on its current frame, store/levels.ts `frameDoc`), the chosen layers, the host's marks —
// while its events become the store's: a gesture's transforms an operation on that frame view (with the gesture's
// turn, for an evolving layer's rotation), a click a selection, the view's zoom; a gesture the funnel refused or left
// as it was is shown again (the objects go back), and so is the frame when a font becomes ready (a text measured
// again). After each step (an operation, an undo, a redo), the host's `onChange` with the whole document and the undo
// steps it may keep.
import { useEffect, useEffectEvent, type RefObject } from 'react';
import { applyNodeEdit } from './engine/nodes';
import { readTheme } from './engine/theme';
import type { EngineKit } from './engine/types';
import { setTransforms, snapperOf } from './snapping';
import { onFontReady } from '../../../fonts';
import { useEditorStore } from './store/context';
import { frameDoc, rootDoc } from './store/levels';
import { shownDoc } from './rich/session';
import { blobsOf, keptPast } from './store/kept';
import type { EditorStoreState } from './store/state';
import type { DrawEditorProps } from './types';

export interface CanvasParts {
  /** Where the engine puts its canvases. */
  stage: RefObject<HTMLDivElement | null>;
  /** The free area between the overlay's bars (editor.css). */
  free: RefObject<HTMLDivElement | null>;
  /** A hidden element of the editor, to read the theme's colours. */
  probe: RefObject<HTMLSpanElement | null>;
}

/** The host's marks, shown at the project's level only (a composition opened is a board of its own). */
const marksOf = (s: EditorStoreState) => (s.level.length ? null : s.host.marks);

export function useCanvas(kit: EngineKit, parts: CanvasParts, onChange: DrawEditorProps['onChange']) {
  const store = useEditorStore();
  const changed = useEffectEvent((s: EditorStoreState) => {
    const doc = rootDoc(s);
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
      transformed: (changes, turned) => {
        const s = store.getState();
        const view = frameDoc(s);
        s.apply(setTransforms(view, changes), { turned });
        const now = store.getState();
        if (frameDoc(now) === view) engine.show(view, now.blobs, now.frame); // refused, or nothing changed
      },
      selection: ids => store.getState().select(ids),
      view: v => store.getState().set({ zoom: v.zoom }),
      nodeChosen: node => store.getState().set({ node }),
      nodeEdited: e => store.getState().apply(applyNodeEdit(frameDoc(store.getState()), e)),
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
    let shown = shownDoc(s);
    engine.show(shown, s.blobs, s.frame);
    engine.select(s.selection);
    engine.pageMarks(marksOf(s));
    place();
    const unsubscribe = store.subscribe(next => {
      const prev = s;
      s = next;
      const view = shownDoc(next);
      if (view !== shown || next.blobs !== prev.blobs || next.frame !== prev.frame)
        engine.show((shown = view), next.blobs, next.frame);
      if (next.selection !== prev.selection) engine.select(next.selection);
      if (next.node !== prev.node) engine.chooseNode(next.node);
      if (marksOf(next) !== marksOf(prev)) engine.pageMarks(marksOf(next));
    });
    // a font ready: a text's state between two steps measured again (fonts/measure.ts `currentMeasure`), shown when
    // the frame view changed by it — not while a text is being written: then at the store's next change
    const fonts = onFontReady(() => {
      const now = store.getState();
      const view = shownDoc(now);
      if (view !== shown && !engine.editing()) engine.show((shown = view), now.blobs, now.frame);
    });
    store.getState().set({ engine });
    return () => {
      unsubscribe();
      fonts();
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
        if (rootDoc(next) !== rootDoc(prev)) changed(next);
      }),
    [store],
  );
}
