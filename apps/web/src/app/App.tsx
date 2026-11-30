// The panel: the header (Header.tsx), the left drawer (the players, the chat in a game: LeftDrawer.tsx), the stage
// (the activity, or a page instead of it: Stage.tsx, pages/), the right drawer (the settings: settings/). This file
// holds what they share: which drawer and tab are open, the window to change my code; and, once for the panel, the
// hover tip of the names behind a count and the Toasts (the errors of my actions outside the chat: the store's fail),
// and the image viewer, over everything under the header (openspec: add-image-viewer).
import { useState } from 'react';
import { newCode } from '@slopesque/engines';
import { useBodyClasses, useIconSeen, useShellEscape, useTheme, useUnreadChat, useVoteOpensChat } from './hooks';
import { Header } from './Header';
import { LeftDrawer, type LeftTab } from './LeftDrawer';
import { NoticeModal } from './pages/NoticeModal';
import { SettingsDrawer, type SettingsTab } from './settings/SettingsDrawer';
import { Stage } from './Stage';
import { useStore } from './store';
import { HoverTip, Toaster } from '../design';
import { CodeModal } from '../features/account/CodeModal';
import { ImageViewer } from '../features/chat/viewer/ImageViewer';
import type { CodeMode } from '../features/account/model';
import { chatSeen, unreadPlaces } from '../lib/unread';

const EMBED = new URLSearchParams(location.search).has('embed');

export function App() {
  const { device, fatal, account, room, roomStatus } = useStore();
  const [leftOpen, setLeftOpen] = useState(innerWidth >= 640);
  const [rightOpen, setRightOpen] = useState(false);
  const [tab, setTab] = useState<SettingsTab>('profile');
  const [leftTab, setLeftTab] = useState<LeftTab>('chat');
  const [codeModal, setCodeModal] = useState<{ first: boolean; start: CodeMode | null } | null>(null);
  const [welcomeCode] = useState(() => newCode()); // drawn at the first launch; kept only after « Continuer »
  useTheme(device.theme);

  const first = !device.code;
  const blocked = first || !!fatal || roomStatus !== 'ok' || !room || !account;
  const act = room?.activity.activity ?? 'chat';
  useBodyClasses({ activity: room?.activity.activity, room: !!room, left: leftOpen, right: rightOpen, blocked, first });
  useShellEscape(
    {
      codeModal: !!codeModal,
      closeCode: () => setCodeModal(null),
      right: rightOpen,
      closeRight: () => setRightOpen(false),
    },
    EMBED,
  );
  useVoteOpensChat(room, act, () => {
    setLeftOpen(true);
    setLeftTab('chat');
  });

  // the chat's new messages: on the drawer's button while it is closed, on its Chat tab while it is open on another tab
  const unread = unreadPlaces(
    useUnreadChat(blocked || chatSeen(act === 'chat', leftOpen, leftTab), act !== 'chat'),
    leftOpen,
  );
  useIconSeen(); // and the extension icon's badge: the panel open is « seen »

  const openSettings = (t: SettingsTab) => {
    setRightOpen(true);
    setTab(t);
  };
  return (
    <>
      <Header
        first={first}
        embed={EMBED}
        unread={unread.button}
        onPlayers={() => setLeftOpen(!leftOpen)}
        onProfile={() => {
          setRightOpen(!rightOpen);
          setTab('profile');
        }}
      />
      <div className="main">
        <LeftDrawer
          tab={leftTab}
          onTab={setLeftTab}
          onClose={() => setLeftOpen(false)}
          blocked={blocked}
          unread={unread.tab}
        />
        <Stage
          welcomeCode={welcomeCode}
          blocked={blocked}
          onCode={mode => setCodeModal({ first: true, start: mode })}
          onRooms={() => openSettings('extension')}
          onGameSettings={() => openSettings('game')}
        />
        <SettingsDrawer
          open={rightOpen}
          tab={tab}
          onTab={setTab}
          onClose={() => setRightOpen(false)}
          first={first}
          onCode={() => setCodeModal({ first: false, start: null })}
        />
        <ImageViewer />
      </div>
      {room?.notice && <NoticeModal notice={room.notice} />}
      {codeModal && (
        <CodeModal
          first={codeModal.first}
          start={codeModal.start}
          onClose={() => setCodeModal(null)}
          onDone={() => setCodeModal(null)}
        />
      )}
      <HoverTip />
      <Toasts />
    </>
  );
}

function Toasts() {
  const toasts = useStore(s => s.toasts),
    drop = useStore(s => s.dropToast);
  return <Toaster toasts={toasts} onClose={drop} />;
}
