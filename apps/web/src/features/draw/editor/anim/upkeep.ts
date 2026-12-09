// What the model asks the editor to render after a step (design.md § 9, add-draw-app 4.6), done here so that no
// action has to think of it: one job (`cellJob`) — the cells of 32 stamps or more flattened, or an animation down to
// one frame (from two or more) made still —, its cells rendered in order, their pictures taken by the model
// (`applyCellJob`). The result replaces the present without a step of its own (`settle`, with the pictures' blobs):
// the undo of the step that caused it undoes it too. Only after a forward step (nothing to redo): an undo never
// flattens again.
import { useEffect } from 'react';
import { applyCellJob, cellJob, layerById, type CellJob, type DrawDocument, type RenderedAsset } from '@slopesque/draw';
import { pictureAsset } from '../assets';
import { useEditorStore } from '../store/context';
import type { EditorStore } from '../store/state';
import { rootDoc } from '../store/levels';

/** The job's cells rendered, in order, then taken by the present. */
async function run(store: EditorStore, doc: DrawDocument, job: CellJob) {
  const renderer = store.getState().renderer;
  if (!renderer) return;
  const pictures: RenderedAsset[] = [];
  const blobs = new Map<string, Blob>();
  for (const t of job.cells) {
    const layer = layerById(doc, t.layer);
    if (layer?.kind !== 'frames') throw new Error('no animated layer'); // the job comes from `doc`: never
    const made = await pictureAsset(await renderer.cell(doc, store.getState().blobs, layer, t.cell));
    for (const [id, blob] of made.blobs) blobs.set(id, blob);
    pictures.push(made.asset);
  }
  const s = store.getState();
  s.settle(applyCellJob(rootDoc(s), job, pictures), blobs);
}

/** Watches the editor's steps (one job at a time; a step made meanwhile is looked at once the job ends). */
export function watchUpkeep(store: EditorStore): () => void {
  let busy = false;
  let again = false;
  let seen = rootDoc(store.getState());
  const look = async (): Promise<void> => {
    if (busy) return void (again = true);
    const h = store.getState().history;
    const prev = seen;
    seen = h.present.doc;
    if (h.future.length || prev === h.present.doc) return;
    const job = cellJob(prev, h.present.doc);
    if (!job) return;
    busy = true;
    try {
      await run(store, h.present.doc, job);
    } catch {
      // a picture that can't be rendered: the cell stays as it is (still drawn by its stamps)
    } finally {
      busy = false;
    }
    if (again) {
      again = false;
      return look();
    }
  };
  return store.subscribe((next, prev) => {
    if (next.history !== prev.history) void look();
  });
}

export function useAnimUpkeep() {
  const store = useEditorStore();
  useEffect(() => watchUpkeep(store), [store]);
}
