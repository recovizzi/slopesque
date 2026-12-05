// An animated file pasted or dropped in the editor (spec draw-app « Importer, coller, déposer », « Animation : importer
// un GIF »; the profile's `imports.animated`): an animated layer (the project becomes animated, or the file is re-timed
// onto its timeline), chosen; past the limits the reduction window asks first (its « Image fixe » or a single
// picture: `still`, the caller imports the first picture). A still canvas larger than an animation's side refuses
// the animation (its notice) and takes the first picture too.
import type { EditorStore } from '../store/store';
import { withinBudget } from '../import/budget';
import { animatedSource, placeAnimation, readAnimation } from './animated';
import type { FrameDecoder } from './decode';
import { admit, askInEditor } from './reduction';
import { frameDoc } from '../store/levels';

/** What became of it: added, the layers' limit reached, cancelled, or to be taken as a still picture. */
export type AnimatedImport = 'added' | 'full' | 'cancelled' | 'still';

export async function importAnimation(store: EditorStore, file: Blob, decoder?: FrameDecoder): Promise<AnimatedImport> {
  const anim = store.getState().profile.animation;
  if (!anim || !store.getState().profile.imports.animated) return 'still';
  const read = await readAnimation(file, decoder);
  if (!read) return 'still';
  const admitted = await admit(read.info, anim, askInEditor(store, read.info));
  if (admitted === null) return 'cancelled';
  if (admitted === 'still') return 'still';
  const src = await animatedSource(read, admitted);
  const s = store.getState();
  const placed = placeAnimation(frameDoc(s), src, 0, s.profile);
  if (!placed.ok) {
    s.apply(placed, { adding: 'frames' }); // its notice: no room for a layer, or a canvas too large
    return placed.refusal.kind === 'layers' ? 'full' : 'still';
  }
  const blobs = new Map([[src.asset.id, file]]);
  if (!withinBudget(store, placed.doc, blobs)) return 'full'; // 40 MB: its notice, before the layer enters
  s.addBlobs(blobs);
  s.apply(placed, { select: [placed.id], adding: 'frames' });
  return 'added';
}
