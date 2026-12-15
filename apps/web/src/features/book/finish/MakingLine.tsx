// Where an output says how its file is coming (making.ts): its progress on a meter with « Annuler », why it failed, or
// the file saved (« pipo-le-petit-nuage.epub enregistré · 9 Mo »). Nothing while idle.
import { Button, Meter, Note } from '../../../design';
import { formatBytes } from '../../../lib/bytes';
import { progressText, type Making } from './making';

export function MakingLine({ state, onCancel }: { state: Making; onCancel: () => void }) {
  if (state.kind === 'idle') return null;
  if (state.kind === 'failed')
    return (
      <Note tone="danger" className="mph-making" as="div">
        {state.message}
      </Note>
    );
  if (state.kind === 'saved')
    return (
      <Note tone="ok" size="sm" className="mph-making" as="div">
        {state.name} enregistré · {formatBytes(state.bytes)}
      </Note>
    );
  return (
    <div className="mph-making" role="status">
      <p className="mph-making-line">{progressText(state)}</p>
      <Meter value={state.total ? state.done / state.total : 0} size="md" label="Fabrication" />
      <Button variant="ghost" size="sm" onClick={onCancel}>
        Annuler
      </Button>
    </div>
  );
}
