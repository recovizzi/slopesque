// The left drawer: in the Chat activity, its players and the Palmarès; in a game (or while a personal app is shown:
// openspec add-personal-apps), the chat beside the stage, the
// ranking (a game with points) or the players, and the Palmarès kept for every game. In a game, the Chat tab counts
// the chat's new messages while another tab is chosen (openspec add-unread-badge).
import { scoreKey, type MemberView } from '@slopesque/shared';
import { request } from './net';
import { useStore } from './store';
import { Drawer, IconButton, Tabs, type TabItem } from '../design';
import { Chat } from '../features/chat/Chat';
import { People } from '../features/rooms/People';
import { Ranking } from '../features/palmares/Ranking';
import { Palmares } from '../features/palmares/Palmares';
import type { UnreadBadge } from '../lib/unread';

export type LeftTab = 'chat' | 'ranking' | 'palmares';
const CHAT_TAB: TabItem<LeftTab> = { id: 'chat', label: 'Chat', icon: 'chat', title: 'Chat' };
const RANKING_TAB: TabItem<LeftTab> = { id: 'ranking', label: 'Classement', icon: 'trophy', title: 'Classement' };
const PLAYERS_TAB: TabItem<LeftTab> = { id: 'ranking', label: 'Joueurs', icon: 'users', title: 'Joueurs' };
const PALMARES_TAB: TabItem<LeftTab> = {
  id: 'palmares',
  label: 'Palmarès',
  icon: 'chart',
  title: 'Palmarès : victoires et taux de victoire, gardés dans le temps',
};

interface LeftDrawerProps {
  tab: LeftTab;
  onTab: (t: LeftTab) => void;
  open: boolean;
  onClose: () => void;
  /** A room that can't be entered: no chat. */
  blocked: boolean;
  /** The chat's messages not seen while another tab is chosen (useUnreadChat, unreadPlaces): a Counter on the Chat
   *  tab, red, blue when one mentions me. */
  unread: UnreadBadge;
  /** A personal app is shown: the chat is here, as in a game. */
  app?: boolean;
}

export function LeftDrawer({ tab, onTab, open, onClose, blocked, unread, app = false }: LeftDrawerProps) {
  const room = useStore(s => s.room),
    account = useStore(s => s.account);
  const act = room?.activity.activity ?? 'chat',
    scored = !!room && scoreKey(room.activity) !== null; // the others have no points: their players
  const giveHost = async (m: MemberView) => {
    const r = await request('host:give', { to: m.id });
    if (!r.ok) useStore.getState().fail(r.error);
  };
  const close = <IconButton icon="close" label="Fermer le panneau" title="Fermer" onClick={onClose} />;
  if (!room || !account) return <Drawer side="left" open={open} />;
  if (act === 'chat' && !app)
    return (
      <Drawer side="left" open={open}>
        <Tabs
          variant="icons"
          value={tab === 'palmares' ? 'palmares' : 'ranking'}
          onChange={onTab}
          tabs={[PLAYERS_TAB, PALMARES_TAB]}
        >
          {close}
        </Tabs>
        {tab === 'palmares' ? <Palmares /> : <People onGiveHost={giveHost} />}
      </Drawer>
    );
  return (
    <Drawer side="left" open={open}>
      <Tabs
        variant="icons"
        value={tab}
        onChange={onTab}
        tabs={[
          { ...CHAT_TAB, count: unread.count, countLabel: unread.label, countTone: unread.tone },
          scored ? RANKING_TAB : PLAYERS_TAB,
          PALMARES_TAB,
        ]}
      >
        {close}
      </Tabs>
      {tab === 'chat' ? (
        !blocked && <Chat />
      ) : tab === 'palmares' ? (
        <Palmares />
      ) : scored ? (
        <Ranking onGiveHost={giveHost} />
      ) : (
        <People onGiveHost={giveHost} />
      )}
    </Drawer>
  );
}
