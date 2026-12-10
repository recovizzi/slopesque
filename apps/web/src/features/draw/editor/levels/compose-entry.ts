// Whether « Animer ce calque » / « Animer ensemble » is offered for the chosen layers, and why it can't be done (the
// « ⋯ » of a layer and Ctrl+G read the same rule). Null: not offered — no compositions in the profile, nothing chosen,
// or a composition alone (it opens, it is not animated again). A canvas too large is offered: composing proposes
// « Réduire à 800 px ».
import { composeRefusal, type DrawDocument, type EditorProfile, type Id, type LevelPath } from '@slopesque/draw';
import { refusalReason } from '../overlay/refusals';

export function composeEntry(
  doc: DrawDocument,
  ids: readonly Id[],
  level: LevelPath,
  profile: EditorProfile,
): { reason: string | null } | null {
  if (!profile.comp || !profile.animation || !ids.length) return null;
  if (ids.length === 1 && doc.layers.find(l => l.id === ids[0])?.kind === 'comp') return null;
  const refusal = composeRefusal(doc, ids, level, profile);
  return { reason: refusal && refusal.kind !== 'side' ? refusalReason(refusal) : null };
}
