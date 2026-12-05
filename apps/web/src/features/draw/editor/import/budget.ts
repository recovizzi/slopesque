// The project's weight against the profile's `limits.projectBytes` (spec « Projets sur l'appareil »: « Ce projet
// dépasse 40 Mo. »): what an import or a mix would make the project weigh — the model's `projectBytes`, the measure the
// storage uses for a save — is checked BEFORE it enters the project (the whole document the commit funnel would make
// of a result built on the frame view, or on the view `on` says: store/funnel.ts); past the limit its notice is
// shown and nothing changes.
import { projectBytes, type DrawDocument } from '@slopesque/draw';
import { funnel, type Base } from '../store/funnel';
import type { EditorStore } from '../store/store';
import type { DrawBlobs } from '../types';

/** `doc` (with the new blobs `added`) fits the profile's weight limit; false: its notice is shown. A result the
 *  funnel refuses passes: `apply` says why. */
export function withinBudget(store: EditorStore, doc: DrawDocument, added?: DrawBlobs, on?: Base): boolean {
  const s = store.getState();
  const limit = s.profile.limits.projectBytes;
  const made = funnel(s, doc, { on });
  if (!made.ok) return true;
  const bytes = projectBytes(made.doc, added ?? new Map(), s.blobs);
  if (bytes <= limit) return true;
  s.set({ notice: { kind: 'limit', refusal: { kind: 'bytes', limit, count: bytes }, adding: null } });
  return false;
}
