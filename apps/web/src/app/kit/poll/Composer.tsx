// ?kit: the Sondage's composer (features/poll/compose/PollComposer.tsx, openspec: add-poll-app), as the applications'
// shell mounts it: in a stage, its first settings (5 min, nominative) and the room's members (5 online of 6) set in
// the store once, as a room would (the kit has no server: « Envoyer dans le chat » says the refusal).
import { useState } from 'react';
import type { AccountView, MemberView, RoomState } from '@slopesque/shared';
import { useStore } from '../../store';
import { PollComposer } from '../../../features/poll/compose/PollComposer';
import { FIRST_SETTINGS } from '../../../features/poll/compose/send';
import { emptyDraft } from '../../../features/poll/model';

export const title = 'Compositeur du Sondage';
export const order = 10;

const member = (id: string, name: string, hue: number, here = true) =>
  ({ id, name, hue, presence: here ? 'here' : 'away', awaySince: here ? null : 0, playing: true }) as MemberView;
if (!useStore.getState().room)
  useStore.setState({
    account: { id: 'lea', name: 'Léa' } as AccountView,
    room: {
      members: [
        member('lea', 'Léa', 222),
        member('hugo', 'Hugo', 190),
        member('tom', 'Tom', 10),
        member('zoe', 'Zoé', 140),
        member('max', 'Max', 280),
        member('eve', 'Ève', 40, false),
      ],
      stickers: [],
      emoji: [],
      hostId: 'hugo',
      cards: { look: { trumps: null, back: null } } as RoomState['cards'], // the cards' look (the table's pieces)
    } as Partial<RoomState> as RoomState,
  });

export default function ComposerDemo() {
  const [draft, setDraft] = useState(() => emptyDraft()),
    [settings, setSettings] = useState(FIRST_SETTINGS);
  return (
    <div className="kit-composer">
      <PollComposer draft={draft} onDraft={setDraft} settings={settings} onSettings={setSettings} />
    </div>
  );
}
