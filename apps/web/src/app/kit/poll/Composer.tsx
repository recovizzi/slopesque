// ?kit: the Sondage's composer (features/poll/compose/PollComposer.tsx, openspec: add-poll-app), as the applications'
// shell mounts it: in a stage, its first settings (5 min, nominative) and the room's members (5 online of 6) set in
// the store when the section first shows, as a room would (the kit has no server: « Envoyer dans le chat » says the refusal).
import { useState } from 'react';
import { useStore } from '../../store';
import { account, member, roomState } from '../../../testing/room';
import { PollComposer } from '../../../features/poll/compose/PollComposer';
import { FIRST_SETTINGS } from '../../../features/poll/compose/send';
import { emptyDraft } from '../../../features/poll/model';

export const title = 'Compositeur du Sondage';
export const order = 10;

// The kit has no server: the section seeds the store the first time it is shown (not when the page loads), only if no
// room is there yet.
function seedRoom() {
  if (useStore.getState().room) return;
  const here = (id: string, name: string, hue: number) => member({ id, name, hue, playing: true });
  useStore.setState({
    account: account({ id: 'lea', name: 'Léa' }),
    room: roomState({
      hostId: 'hugo',
      members: [
        here('lea', 'Léa', 222),
        here('hugo', 'Hugo', 190),
        here('tom', 'Tom', 10),
        here('zoe', 'Zoé', 140),
        here('max', 'Max', 280),
        member({ id: 'eve', name: 'Ève', hue: 40, presence: 'away', awaySince: 0, playing: true }),
      ],
    }),
  });
}

export default function ComposerDemo() {
  const [draft, setDraft] = useState(() => {
      seedRoom();
      return emptyDraft();
    }),
    [settings, setSettings] = useState(FIRST_SETTINGS);
  return (
    <div className="kit-composer">
      <PollComposer draft={draft} onDraft={setDraft} settings={settings} onSettings={setSettings} />
    </div>
  );
}
