// An ink stroke stays an object of its layer (spec « Pinceau et calque d'encre »): the brush's « Traits » choice (or a
// double click on an ink layer with Sélection) lets one stroke be chosen, moved by dragging, recoloured (the primary
// colour), deleted (Suppr). The chosen stroke is the editor's (`stroke` in the store); its outline is shown in the
// accent while the choice is on. Pure parts: which ink layer, which stroke; the session (brush.tsx) drags it; the hook
// keeps the outline on the canvas in line with the store. The choice goes when the brush leaves « Traits »
// (`setPicking`), when the tool changes (the store's `setTool`), and when its stroke leaves the document
// (store/follow.ts).
import {
  inkOutlineD,
  inkStrokeAt,
  layerMatrix,
  removeInkStroke,
  type DrawDocument,
  type Id,
  type InkLayer,
  type InkStroke,
  type Pt,
} from '@slopesque/draw';
import { showPreview } from '../engine/channels';
import type { DrawEngine, PreviewMark } from '../engine/types';
import type { ChosenStroke, EditorStore, EditorStoreState } from '../store/state';
import { optionsOf } from './options';
import type { ToolDef } from './types';
import { frameDoc } from '../store/levels';

/** The chosen stroke and its layer, while both are in the document (else null). */
export function chosenStroke(doc: DrawDocument, c: ChosenStroke | null): { layer: InkLayer; stroke: InkStroke } | null {
  if (!c) return null;
  const layer = doc.layers.find(l => l.id === c.layer);
  if (layer?.kind !== 'ink') return null;
  const stroke = layer.strokes.find(s => s.id === c.stroke);
  return stroke ? { layer, stroke } : null;
}

/** How near a stroke a click chooses it (screen px). */
export const STROKE_REACH = 6;

/** The topmost stroke under a canvas point, among the visible, unlocked ink layers (the chosen layers first);
 *  `reach`: how near its outline (canvas px). */
export function strokeAt(
  doc: DrawDocument,
  p: Pt,
  chosen: readonly Id[] = [],
  reach = STROKE_REACH,
): ChosenStroke | null {
  const inks = doc.layers.filter((l): l is InkLayer => l.kind === 'ink' && !l.hidden && !l.locked).reverse();
  const order = [...inks.filter(l => chosen.includes(l.id)), ...inks.filter(l => !chosen.includes(l.id))];
  for (const l of order) {
    const stroke = inkStrokeAt(l, p, reach);
    if (stroke) return { layer: l.id, stroke };
  }
  return null;
}

/** The outline of the chosen stroke, on the canvas (none: no mark). */
export function strokeMarks(doc: DrawDocument, c: ChosenStroke | null): PreviewMark[] {
  const s = chosenStroke(doc, c);
  const d = s ? inkOutlineD(s.stroke, layerMatrix(s.layer.t)) : '';
  return d ? [{ d, fill: false }] : [];
}

/** Suppr with a stroke chosen: that stroke goes (its layer with its last stroke); false: no stroke chosen. */
export function deleteChosenStroke(store: EditorStore): boolean {
  const s = store.getState();
  const doc = frameDoc(s);
  const c = chosenStroke(doc, s.stroke);
  if (!c) return false;
  s.apply(removeInkStroke(doc, c.layer.id, c.stroke.id));
  s.set({ stroke: null });
  return true;
}

/** The brush's options that matter here. */
interface Picking {
  pick: boolean;
}

/** The brush's « Traits » on or off (off: no stroke chosen any more, dropped first). */
export function setPicking(store: EditorStore, brush: ToolDef<Picking>, pick: boolean): void {
  const s = store.getState();
  if (!pick && s.stroke) s.set({ stroke: null });
  s.setOptions(brush.id, { pick });
}

/** The stroke choice of the editor: its outline shown while the brush chooses strokes, and a double click on an ink
 *  layer with Sélection going there (the stroke under the pointer chosen, if any). Stops with the returned function. */
export function attachInkStrokes(store: EditorStore, engine: DrawEngine, brush: ToolDef<Picking>): () => void {
  const picking = (s: EditorStoreState) => s.tool === brush.id && optionsOf(s, brush).pick;
  const show = (s: EditorStoreState) => showPreview(engine, 'tool', { marks: strokeMarks(frameDoc(s), s.stroke) });
  const off = store.subscribe((s, prev) => {
    const now = picking(s);
    if (now && (s.stroke !== prev.stroke || s.history !== prev.history || !picking(prev))) show(s);
    else if (!now && picking(prev)) showPreview(engine, 'tool', null);
  });
  const unhook = engine.on({
    doubleClick: ({ p, id }) => {
      const s = store.getState();
      if (s.tool !== 'select') return;
      const doc = frameDoc(s);
      const hit = strokeAt(doc, p, id ? [id] : [], STROKE_REACH / engine.view.get().zoom);
      const layer = doc.layers.find(l => l.id === (hit?.layer ?? id));
      if (layer?.kind !== 'ink' || layer.locked) return;
      setPicking(store, brush, true);
      s.setTool(brush.id);
      s.select([layer.id]);
      s.set({ stroke: hit });
    },
  });
  if (picking(store.getState())) show(store.getState());
  return () => {
    off();
    unhook();
  };
}
