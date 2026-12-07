// « Mixer », « Combiner », « Pixelliser » made (spec « Mixer, combiner, pixelliser »; design.md § 8): the model plans
// (`planMix`, `planPixelise`), the editor makes what needs it — paper.js for a boolean (geometry/boolean.ts), the
// off-screen renderer for a picture — and the model puts the result in place (`apply*`), one step of the history,
// the result chosen. No jump: a picture is rendered in the plan's integer box, one pixel per board pixel (its side
// at most the profile's), and placed exactly on that box; a pixelised layer is rendered straight then given back its
// angle around its centre (`applyPixelise`). The document may change while a picture renders or paper.js loads:
// the result is then dropped (it was made from another document), and so is one that would make the project
// weigh more than its profile allows (import/budget.ts: its notice). One mix at a time per editor. What varies in time
// is baked (levels/bake.ts: a confirmation first).
import {
  applyBoolean,
  applyPixelise,
  applyRasterMix,
  applyVectorMix,
  layerById,
  mixSources,
  planMix,
  planPixelise,
  type BooleanOp,
  type DrawDocument,
  type Id,
  type Layer,
  type RenderedAsset,
  type Rect,
} from '@slopesque/draw';
import { pictureAsset } from '../assets';
import { measureText } from '../fonts/measure';
import { withinBudget } from '../import/budget';
import { combine } from '../geometry/boolean';
import type { EditorStore } from '../store/state';
import type { DrawBlobs } from '../types';
import { frameDoc, levelDoc } from '../store/levels';
import { bakeLayers } from '../levels/bake';

const busy = new WeakSet<EditorStore>();

/** The layers rendered in `box` as a document asset (null: no renderer). */
async function render(
  store: EditorStore,
  layers: readonly Layer[],
  box: Rect,
): Promise<{ asset: RenderedAsset; blobs: DrawBlobs } | null> {
  const s = store.getState();
  if (!s.renderer) return null;
  const pic = await s.renderer.layers(layers, s.blobs, box, { maxSide: s.profile.limits.side, type: 'auto' });
  return pictureAsset(pic);
}

/** The result applied when the document is still the one it was made from; true when applied. */
function settle(store: EditorStore, from: DrawDocument, doc: DrawDocument, id: Id | null, blobs?: DrawBlobs) {
  const s = store.getState();
  if (frameDoc(s) !== from || doc === from) return false;
  if (!withinBudget(store, doc, blobs)) return false; // past 40 MB: its notice, the project unchanged
  if (blobs) s.addBlobs(blobs);
  return s.apply(doc, { select: id ? [id] : [] });
}

async function once(store: EditorStore, work: () => Promise<boolean>): Promise<boolean> {
  if (busy.has(store)) return false;
  busy.add(store);
  try {
    return await work();
  } finally {
    busy.delete(store);
  }
}

/** « Mixer » the layers `ids` (with `op`: « Combiner »); true when the document changed. */
export const mixLayers = (store: EditorStore, ids: readonly Id[], op?: BooleanOp) =>
  once(store, async () => {
    const s = store.getState();
    // what varies in time is seen on the level (the frame view shows an evolving layer still): baked there
    if (planMix(levelDoc(s), ids, s.profile, { op, measure: measureText }).kind === 'bake')
      return bakeLayers(store, ids);
    const doc = frameDoc(s);
    const plan = planMix(doc, ids, s.profile, { op, measure: measureText });
    switch (plan.kind) {
      case 'refused':
        return false;
      case 'vector': {
        const r = applyVectorMix(doc, ids, plan.layer);
        return settle(store, doc, r.doc, r.id);
      }
      case 'boolean': {
        const r = applyBoolean(doc, ids, await combine(plan.op, plan.inputs));
        return settle(store, doc, r.doc, r.id);
      }
      case 'raster': {
        const made = await render(store, mixSources(doc, ids), plan.box);
        if (!made) return false;
        const r = applyRasterMix(doc, ids, { asset: made.asset, box: plan.box });
        return settle(store, doc, r.doc, r.id, made.blobs);
      }
      case 'bake':
        return bakeLayers(store, ids);
    }
  });

/** « Pixelliser » the layer `id`; true when the document changed. */
export const pixeliseLayer = (store: EditorStore, id: Id) =>
  once(store, async () => {
    const s = store.getState();
    const doc = frameDoc(s);
    const plan = planPixelise(doc, id, s.profile, measureText);
    const layer = layerById(doc, id);
    if (plan.kind === 'refused' || !layer) return false;
    const made = await render(store, [{ ...layer, t: plan.t }], plan.box);
    if (!made) return false;
    return settle(store, doc, applyPixelise(doc, id, { asset: made.asset, box: plan.box }), id, made.blobs);
  });
