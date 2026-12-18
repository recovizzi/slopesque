// « Projet à partager (.mph) » (spec F-144b, F-127): the project itself, modifiable, to open in Ma Petite Histoire —
// the same file as a backup (its date kept once the file is handed to the browser: the reminder goes) —, its weight
// read from the device (by the outputs' list).
import { Button } from '../../../design';
import { formatBytes } from '../../../lib/bytes';
import { useStudio } from '../studio/session/state';
import { useFinish } from './context';
import { useMaking } from './making';
import { MakingLine } from './MakingLine';

export function MphOutput({ bytes }: { bytes: number | null }) {
  const finish = useFinish();
  const book = useStudio(s => s.book);
  const { state, make, cancel } = useMaking();
  return (
    <div className="mph-out-body">
      <p className="mph-out-small">
        Tout le projet, modifiable : ses pages, ses images, ses sons et ses polices, sans ses versions. À ouvrir avec «
        Importer un projet .mph » dans Ma Petite Histoire.
      </p>
      <MakingLine state={state} onCancel={cancel} />
      <div className="mph-out-actions">
        <Button
          icon="download"
          disabled={state.kind === 'running'}
          onClick={() =>
            make({
              label: 'Préparation du projet',
              version: 'Projet .mph',
              make: () => finish.store.exportMph(book.id),
              saved: () => finish.amend({ backup: { lastAt: new Date().toISOString() } }).catch(() => {}),
            })
          }
        >
          Télécharger {book.slug}.mph{bytes === null ? '' : ` (${formatBytes(bytes)})`}
        </Button>
      </div>
    </div>
  );
}
