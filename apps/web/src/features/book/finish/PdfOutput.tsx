// « PDF » (spec F-190…F-194): placeholder until its screens land.
import { Note } from '../../../design';
import type { Weigh } from './weights';

export function PdfOutput(_: { weigh: Weigh }) {
  return (
    <div className="mph-out-body">
      <Note size="sm">Le PDF arrive.</Note>
    </div>
  );
}
