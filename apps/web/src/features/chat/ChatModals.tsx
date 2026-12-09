// The windows the chat's commands open: /activity (the kinds of activity, then their format, as the commands read the
// room: what is played, a vote running) and /credit-social.
import { useStore } from '../../app/store';
import { ActivityPicker } from '../activity-picker/ActivityPicker';
import { CreditModal } from '../credit/CreditModal';
import { chooseActivity } from './actions';
import { contextOf } from './commands';
import { useChatComposer, type ChatModal } from './composer/context';
import { useInRoom } from '../../app/session';

/** Nothing (and no reading of the room) while no window is asked. */
export function ChatModals() {
  const { window, openWindow } = useChatComposer();
  return window ? <Modals modal={window} onModal={openWindow} /> : null;
}

function Modals({ modal, onModal }: { modal: NonNullable<ChatModal>; onModal: (m: ChatModal) => void }) {
  const room = useInRoom(),
    me = useStore(s => s.account)!.id;
  const close = () => onModal(null);
  if (modal.kind === 'activity') {
    const ctx = contextOf(room, me, 0); // what is played, a vote running (no time read)
    return (
      <ActivityPicker
        kind={modal.at}
        game={modal.game}
        activity={ctx.activity}
        played={ctx.played}
        seated={room.cards.seats.filter(s => s.player).length}
        host={ctx.host}
        busy={ctx.voting}
        onKind={k => onModal({ kind: 'activity', at: k, game: null })}
        onPick={c => {
          close();
          void chooseActivity(c);
        }}
        onClose={close}
      />
    );
  }
  return <CreditModal members={room.members} initial={modal.to} onClose={close} />;
}
