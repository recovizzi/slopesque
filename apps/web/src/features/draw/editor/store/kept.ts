// What the host keeps with the work (useCanvas.ts's `onChange`, the handle's pictures): the blobs the document and its
// kept undo steps reference, and those steps.
import type { DrawDocument, DrawHistory, EditorProfile, Snapshot } from '@slopesque/draw';
import type { DrawBlobs } from '../types';

/** The blobs the document and these steps reference (what its host keeps with it). */
export function blobsOf(doc: DrawDocument, blobs: DrawBlobs, past: readonly Snapshot[] = []): DrawBlobs {
  const out = new Map<string, Blob>();
  for (const d of [doc, ...past.map(p => p.doc)])
    for (const id of Object.keys(d.assets)) {
      const b = blobs.get(id);
      if (b) out.set(id, b);
    }
  return out;
}

/** The undo steps its host may keep with the work: the newest `limits.keptHistory`, older first (0: none). */
export function keptPast(history: DrawHistory, profile: EditorProfile): readonly Snapshot[] {
  const n = profile.limits.keptHistory;
  return n > 0 ? history.past.slice(-n) : [];
}
