// What the editor renders after a step (design.md § 9, add-draw-app 4.6), as ONE job: the cells of animated layers to
// draw — each as a picture of its base and stamps at its layer's w × h — and how the document takes those pictures.
// An animation down to one frame (from two or more) becomes still: the cells that are more than a picture
// (`stillNeeds`), then `toStill`; otherwise each cell of `FLATTEN_AT` stamps or more is flattened (`cellsToFlatten`,
// `applyFlatten`). The editor renders the cells in order and hands the pictures back in that order.
import { layerById } from '../layer-update.js';
import type { RenderedAsset } from '../rendered.js';
import type { DrawDocument, Id } from '../types.js';
import { applyFlatten, cellsToFlatten, type FlattenTarget } from './cells.js';
import { stillNeeds, toStill } from './still.js';

/** The cells to render after a step, in order, and what their pictures do: flatten those cells, or make the
 *  animation still (then possibly with no cell to render). */
export interface CellJob {
  kind: 'flatten' | 'still';
  cells: FlattenTarget[];
}

/** The job a step from `prev` to `doc` asks (null: none). */
export function cellJob(prev: DrawDocument, doc: DrawDocument): CellJob | null {
  const wasMany = (prev.timeline?.frames.length ?? 0) > 1;
  const frame = doc.timeline?.frames.length === 1 ? doc.timeline.frames[0].id : null;
  if (wasMany && frame) {
    const needs = stillNeeds(doc);
    return needs && { kind: 'still', cells: needs.flatMap(id => cellOf(doc, id, frame)) };
  }
  const cells = cellsToFlatten(doc);
  return cells.length ? { kind: 'flatten', cells } : null;
}

/** The cell an animated layer shows on `frame`, as a target (none: not such a layer, or no cell there). */
function cellOf(doc: DrawDocument, id: Id, frame: Id): FlattenTarget[] {
  const l = layerById(doc, id);
  const cell = l?.kind === 'frames' ? l.cells[frame] : undefined;
  return cell ? [{ layer: id, frame, cell }] : [];
}

/** The job's pictures (one per cell, in order) taken by `doc`: a cell that changed meanwhile is left as it is, an
 *  animation that is no longer of one frame too. */
export function applyCellJob(doc: DrawDocument, job: CellJob, pictures: readonly RenderedAsset[]): DrawDocument {
  if (job.kind === 'flatten') return job.cells.reduce((d, t, i) => applyFlatten(d, t, pictures[i]), doc);
  return toStill(doc, Object.fromEntries(job.cells.map((t, i) => [t.layer, pictures[i]])));
}
