// Baking what varies in time (spec « Composition : mixer et figer »; add-draw-motion design.md § 8): « Mixer » of
// layers one of which varies in time (a composition, an evolving layer, an animated layer), « Figer en images » of a
// composition, « Mixer dans l'animation » of a composition — the same mechanism. The model plans on the open level
// (`planBake`, `planFreeze`, `planCompIntoFrames`: a box and the groups of frames showing the same picture, each with
// its recipe); the renderer draws a few groups first (`weightSamples`) to estimate the weight (`estimateWeight`):
// past the profile's (« Ce projet dépasse 40 Mo. ») refused before the rest is drawn; else a confirmation says what
// happens (`bakeText`: a mixed composition no longer reopens, an evolution is kept frame by frame but no longer edited
// as one), the pictures and the weight (« 24 images, ≈ 6,2 Mo »). Confirmed: every group drawn (the samples kept),
// each picture an asset, the model applies them (`applyBake`, …), the weight checked again with the real pictures,
// one step, the result chosen. The level changed meanwhile, or the confirmation refused: nothing changes. One at a
// time per editor.
import {
  applyBake,
  applyCompIntoFrames,
  applyFreeze,
  compView,
  estimateWeight,
  layerById,
  planBake,
  planCompIntoFrames,
  planFreeze,
  weightSamples,
  type DrawDocument,
  type Id,
  type RenderedAsset,
  type RenderJob,
} from '@slopesque/draw';
import { pictureAsset } from '../assets';
import type { RenderedPicture } from '../engine/render-types';
import { currentMeasure } from '../fonts/measure';
import { commitAsync } from '../store/commit-async';
import { levelDoc, rootDoc } from '../store/levels';
import { askEditor } from '../store/ask';
import type { EditorStore } from '../store/state';
import type { DrawBlobs } from '../types';

/** A bake to make: its job, the view its recipes are drawn in, the words of its confirmation, and its result. */
interface Bake {
  job: RenderJob;
  view: DrawDocument;
  words: { title: string; text: string; confirm: string };
  apply(pictures: RenderedAsset[]): { doc: DrawDocument; id: Id | null };
}

const busy = new WeakSet<EditorStore>();

/** A weight in French (« ≈ 6,2 Mo », « ≈ 380 Ko »). */
export function weightText(bytes: number): string {
  const mb = bytes / (1024 * 1024);
  if (mb >= 0.1) return `≈ ${mb.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} Mo`;
  return `≈ ${Math.max(1, Math.round(bytes / 1024))} Ko`;
}

/** The figures of a confirmation: the frames it covers, its estimated weight. */
export const figuresText = (frames: number, bytes: number) =>
  `${frames} ${frames > 1 ? 'images' : 'image'}, ${weightText(bytes)}`;

/** The answer of the confirmation (the window: levels/BakeConfirm.tsx). */
function ask(store: EditorStore, words: Bake['words'], figures: string): Promise<boolean> {
  return askEditor<boolean>(store, answer => ({ kind: 'bake', ...words, figures, answer }));
}

async function run(store: EditorStore, make: (view: DrawDocument) => Bake | null): Promise<boolean> {
  const s = store.getState();
  const renderer = s.renderer;
  if (!renderer || busy.has(store)) return false;
  const from = levelDoc(s);
  const bake = make(from);
  if (!bake) return false;
  busy.add(store);
  try {
    const { job, view } = bake;
    const drawn = new Map<number, Promise<RenderedPicture>>();
    const draw = (k: number) => {
      let p = drawn.get(k);
      if (!p) {
        p = renderer.job(view, job, k, s.blobs, { type: 'auto' });
        drawn.set(k, p);
      }
      return p;
    };
    const samples = await Promise.all(weightSamples(job).map(draw));
    const still = () => levelDoc(store.getState()) === from;
    if (!still()) return false;
    const at = store.getState();
    const sizes = samples.map(p => p.blob.size);
    const estimate = estimateWeight(rootDoc(at), job, sizes, at.profile, at.blobs);
    if (estimate.refusal) {
      at.set({ notice: { kind: 'limit', refusal: estimate.refusal, adding: null } });
      return false;
    }
    if (!(await ask(store, bake.words, figuresText(estimate.frames, estimate.bytes))) || !still()) return false;
    const made = await Promise.all(job.groups.map((_, k) => draw(k).then(pictureAsset)));
    if (!still()) return false;
    const blobs: DrawBlobs = new Map(made.flatMap(m => [...m.blobs]));
    const pictures = made.map(m => m.asset);
    const r = bake.apply(pictures);
    return commitAsync(store, from, r.doc, { on: 'level', select: r.id ? [r.id] : [], blobs });
  } catch {
    return false; // a picture that could not be made: nothing changes
  } finally {
    busy.delete(store);
  }
}

/** What « Mixer en une animation ? » says: the compositions no longer reopen, the evolutions (`evolving`: how many)
 *  kept but no longer edited as evolutions; else one animated layer. */
export function bakeText(comps: boolean, evolving: number): string {
  const said = [
    comps ? 'Les compositions mixées ne pourront plus être rouvertes : leurs images seront figées.' : '',
    evolving === 1
      ? 'L’évolution sera gardée, figée image par image : elle ne se modifiera plus comme une évolution.'
      : '',
    evolving > 1
      ? 'Les évolutions seront gardées, figées image par image : elles ne se modifieront plus comme des évolutions.'
      : '',
  ].filter(Boolean);
  return said.length ? said.join(' ') : 'Les calques mixés deviendront un seul calque animé, figé image par image.';
}

/** « Mixer » the layers `ids` of the open level when one of them varies in time; false: not such a mix, refused,
 *  or not confirmed. */
export const bakeLayers = (store: EditorStore, ids: readonly Id[]) =>
  run(store, view => {
    const plan = planBake(view, ids, store.getState().profile, { measure: currentMeasure() });
    if (plan.kind === 'refused') return null;
    const sources = plan.sources.map(id => layerById(view, id));
    return {
      job: plan,
      view,
      words: {
        title: 'Mixer en une animation ?',
        text: bakeText(
          sources.some(l => l?.kind === 'comp'),
          sources.filter(l => l?.motion).length,
        ),
        confirm: 'Mixer',
      },
      apply: pictures => applyBake(view, plan, pictures),
    };
  });

/** « Figer en images »: the composition `id` of the open level becomes an animated layer (its first frame: an image
 *  in a still level). */
export const freezeComp = (store: EditorStore, id: Id) =>
  run(store, view => {
    const comp = layerById(view, id);
    const plan = planFreeze(view, id, store.getState().profile, { measure: currentMeasure() });
    if (plan.kind === 'refused' || comp?.kind !== 'comp') return null;
    return {
      job: plan,
      view: compView(view, comp),
      words: {
        title: 'Figer en images ?',
        text: `« ${comp.name} » deviendra un calque animé, à peindre image par image : elle ne pourra plus être rouverte comme composition.`,
        confirm: 'Figer',
      },
      apply: pictures => ({ doc: applyFreeze(view, plan, pictures), id }),
    };
  });

/** « Mixer dans l'animation » of the composition `id`: flattened into the frames `frames` of an animated layer. */
export const flattenComp = (store: EditorStore, id: Id, frames: readonly Id[]) =>
  run(store, view => {
    const comp = layerById(view, id);
    const plan = planCompIntoFrames(view, id, frames);
    if (!plan || comp?.kind !== 'comp') return null;
    return {
      job: plan,
      view,
      words: {
        title: 'Mixer dans l’animation ?',
        text: `« ${comp.name} » sera mixée dans les images du calque animé : elle ne pourra plus être rouverte comme composition.`,
        confirm: 'Mixer',
      },
      apply: pictures => ({ doc: applyCompIntoFrames(view, plan, pictures), id: plan.target }),
    };
  });
