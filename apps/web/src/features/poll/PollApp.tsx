// The Sondage as a personal app (openspec add-personal-apps, add-poll-app): the entry point the apps' registry loads on
// its first opening (features/apps/registry.ts), its own chunk. The standalone composer, its draft and its settings in
// the app's memory (useAppSlot: kept on the device while the app is open — a panel opened again finds them —,
// forgotten when it is closed); the settings start at 5 min, nominative (FIRST_SETTINGS).
import { useStore } from '../../app/store';
import { EmptyState } from '../../design';
import { useAppSlot } from '../apps/api';
import { PollComposer } from './compose/PollComposer';
import { DRAFT, SETTINGS } from './memory';

export function PollApp() {
  const inRoom = useStore(s => !!s.room);
  const [draft, setDraft] = useAppSlot(DRAFT),
    [settings, setSettings] = useAppSlot(SETTINGS);
  if (!inRoom)
    return (
      <EmptyState icon="vote" framed>
        Rejoins un salon pour y envoyer un sondage.
      </EmptyState>
    );
  return <PollComposer draft={draft} onDraft={setDraft} settings={settings} onSettings={setSettings} />;
}
