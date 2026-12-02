// The Sondage as a personal app (openspec add-personal-apps, add-poll-app): the entry point the apps' registry loads on
// its first opening (features/apps/registry.ts), its own chunk. The standalone composer, its draft and its settings in
// the app's memory (useAppMemory: kept on the device while the app is open — a panel opened again finds them —,
// forgotten when it is closed); the settings start from the room's Sondage settings (Profil → Partie).
import { useStore } from '../../app/store';
import { EmptyState } from '../../design';
import { useAppMemory } from '../apps/api';
import { PollComposer } from './compose/PollComposer';
import { firstSettings, type SendSettings } from './compose/send';
import { emptyDraft, type Draft } from './model';

const BLANK = emptyDraft();

export function PollApp() {
  const poll = useStore(s => s.room?.poll);
  const [draft, setDraft] = useAppMemory<Draft>('poll', 'draft', BLANK),
    [settings, setSettings] = useAppMemory<SendSettings>(
      'poll',
      'settings',
      firstSettings(poll ?? { seconds: 300, secret: false }),
    );
  if (!poll)
    return (
      <EmptyState icon="vote" framed>
        Rejoins un salon pour y envoyer un sondage.
      </EmptyState>
    );
  return <PollComposer draft={draft} onDraft={setDraft} settings={settings} onSettings={setSettings} />;
}
