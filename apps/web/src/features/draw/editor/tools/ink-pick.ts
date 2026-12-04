// An ink stroke stays an object of its layer (spec « Pinceau et calque d'encre »): the brush's « Traits » choice (or a
// double click on an ink layer with Sélection) lets one stroke be chosen, moved by dragging, recoloured (the primary
// colour), deleted (Suppr). The chosen stroke is the editor's (`stroke` in the store); its outline is shown in the
// accent while the choice is on. Pure parts: which ink layer, which stroke; the session (brush.tsx) drags it; the hook
// keeps the outline and the choice in line with the store.
import { useEffect } from 'react';
import {
  inkOutlineD,
  inkStrokeAt,
  layerMatrix,
  recolour,
  recolourInkStroke,
  removeInkStroke,
  type ColourRole,
  type DrawDocument,
  type Id,
  type InkLayer,
  type InkStroke,
  type Pt,
  type Rgba,
} from '@slopesque/draw';
import type { PreviewMark } from '../engine/types';
import { useEditor, useEditorStore } from '../store/context';
import type { ChosenStroke, EditorStore, EditorStoreState } from '../store/store';
import { optionsOf } from './options';
import type { ToolDef } from './types';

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

/** A colour chosen (the colours' bar): the chosen stroke takes the primary on its own; otherwise the chosen layers
 *  are recoloured by Paint's rule. */
export function recolourChoice(s: EditorStoreState, doc: DrawDocument, role: ColourRole, colour: Rgba): DrawDocument {
  const c = chosenStroke(doc, s.stroke);
  if (c && role === 'primary') return recolourInkStroke(doc, c.layer.id, c.stroke.id, colour);
  return recolour(doc, s.selection, role, colour);
}

/** Suppr with a stroke chosen: that stroke goes (its layer with its last stroke); false: no stroke chosen. */
export function deleteChosenStroke(store: EditorStore): boolean {
  const s = store.getState();
  const doc = s.history.present;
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

/** The stroke choice of the editor: its outline shown while the brush chooses strokes, the choice dropped when the
 *  brush leaves that mode, and a double click on an ink layer with Sélection going there (the stroke under the
 *  pointer chosen, if any). */
export function useInkStrokes(brush: ToolDef<Picking> | undefined) {
  const store = useEditorStore();
  const engine = useEditor(s => s.engine);
  useEffect(() => {
    if (!engine || !brush) return;
    const picking = (s: EditorStoreState) => s.tool === brush.id && optionsOf(s, brush).pick;
    const show = (s: EditorStoreState) => engine.preview({ marks: strokeMarks(s.history.present, s.stroke) });
    const off = store.subscribe((s, prev) => {
      if (s.stroke && (!picking(s) || !chosenStroke(s.history.present, s.stroke))) return s.set({ stroke: null });
      const now = picking(s);
      if (now && (s.stroke !== prev.stroke || s.history !== prev.history || !picking(prev))) show(s);
      else if (!now && picking(prev)) engine.preview(null);
    });
    const unhook = engine.on({
      doubleClick: ({ p, id }) => {
        const s = store.getState();
        if (s.tool !== 'select') return;
        const doc = s.history.present;
        const hit = strokeAt(doc, p, id ? [id] : [], STROKE_REACH / engine.view.get().zoom);
        const layer = doc.layers.find(l => l.id === (hit?.layer ?? id));
        if (layer?.kind !== 'ink' || layer.locked) return;
        s.setOptions(brush.id, { pick: true });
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
  }, [engine, brush, store]);
}
