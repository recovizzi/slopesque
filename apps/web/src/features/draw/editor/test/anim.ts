// Test helpers of the animation: an animated document of n frames (blank cells, 100 ms each; Carré 800 × 800, its
// animated layer « Animation »), its frame ids, and a store on it.
import { addFrame, emptyDocument, FULL_PROFILE, type DrawDocument, type Id } from '@slopesque/draw';
import { storeOf } from './docs';

export function animated(n: number): DrawDocument {
  let doc = emptyDocument({ format: 'square', background: null, animated: true });
  for (let i = 1; i < n; i++) {
    const r = addFrame(doc, '', FULL_PROFILE);
    if (!r.ok) throw new Error('refused');
    doc = r.doc;
  }
  return doc;
}

export const frameIds = (doc: DrawDocument): Id[] => (doc.timeline?.frames ?? []).map(f => f.id);

/** The animated layer's id. */
export const framesLayer = (doc: DrawDocument): Id => doc.layers.find(l => l.kind === 'frames')!.id;

export const animStore = (n: number) => storeOf(animated(n));
