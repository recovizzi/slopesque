// « Publier en ligne »: the publication's output (placeholder until its screens land).
import { Note } from '../../../design';
import type { Weigh } from '../finish/weights';

/** Why the publication cannot be chosen now (the output greyed, its reason under it); null: it can. */
export function usePublishReason(): string | null {
  return null;
}

export function PublishOutput(_: { weigh: Weigh }) {
  return (
    <div className="mph-out-body">
      <Note size="sm">La publication arrive.</Note>
    </div>
  );
}
