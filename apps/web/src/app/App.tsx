// The panel: the header (Header.tsx), the left drawer (the players, the chat in a game or beside a personal app:
// LeftDrawer.tsx), the stage (the activity, a personal app, or a page instead of it: Stage.tsx, pages/), the right
// drawer (the settings: settings/). This file holds what they share: which drawer and tab are open, the window to
// change my code, the personal app shown (features/apps/store.ts, openspec add-personal-apps) — the drawer folded for an
// app that asks for room (features/apps/fold.ts) —; and, once for the panel, the hover tip of the names behind a count
// and the Toasts (the errors of my actions outside the chat: the store's fail), and the image viewer, over everything
// under the header (openspec: add-image-viewer); the chat's YouTube player, kept while its message is not shown
// (openspec: fix-chat-youtube).
import { useEffect, useEffectEvent, useLayoutEffect, useState } from 'react';
import { newCode } from '@slopesque/engines';
import {
  useBodyClasses,
  useIconSeen,
  useRoomEmojiReady,
  useRoomCall,
  useShellEscape,
  useTheme,
  useUnreadChat,
  useVoteOpensChat,
} from './hooks';
import { Header } from './Header';
import { LeftDrawer, type LeftTab } from './LeftDrawer';
import { NoticeModal } from './pages/NoticeModal';
import { SettingsDrawer, type SettingsTab } from './settings/SettingsDrawer';
import { Stage } from './Stage';
import { useStore } from './store';
import { HoverTip, Toaster } from '../design';
import { CodeModal } from '../features/account/CodeModal';
import { AppDialogs } from '../features/apps/AppDialogs';
import { useLeftDrawer } from '../features/apps/fold';
import { useApps } from '../features/apps/store';
import { onChatShow } from '../features/chat/insert';
import { ChatVideoHost } from '../features/chat/video/ChatVideoHost';
import { ImageViewer } from '../features/viewer/ImageViewer';
import { DocReaderHost } from '../features/richtext';
import { useSoundSetup } from '../features/sound/setup';
import type { CodeMode } from '../features/account/model';
import { appsScope } from '../lib/app-memory';
import { chatSeen, unreadPlaces } from '../lib/unread';

const EMBED = new URLSearchParams(location.search).has('embed');

export function App() {
  const device = useStore(s => s.device),
    fatal = useStore(s => s.fatal),
    accountId = useStore(s => s.account?.id),
    roomStatus = useStore(s => s.roomStatus),
    inRoom = useStore(s => !!s.room),
    act = useStore(s => s.room?.activity.activity ?? 'chat'),
    notice = useStore(s => s.room?.notice ?? null);
  const [rightOpen, setRightOpen] = useState(false);
  const [tab, setTab] = useState<SettingsTab>('profile');
  const [leftTab, setLeftTab] = useState<LeftTab>('chat');
  const [codeModal, setCodeModal] = useState<{ first: boolean; start: CodeMode | null } | null>(null);
  const [welcomeCode] = useState(() => newCode()); // drawn at the first launch; kept only after « Continuer »
  useTheme(device.theme);
  useRoomEmojiReady(inRoom);

  const first = !device.code;
  const blocked = first || !!fatal || roomStatus !== 'ok' || !inRoom || !accountId;
  // the personal apps of this server and account, found again on the device; one shown: the chat goes to the drawer
  const scope = appsScope(device.server, accountId ?? '');
  useLayoutEffect(() => useApps.getState().load(scope), [scope]);
  // an app left out of the foreground for a week closes by itself: checked at load (above), then every ten minutes
  useEffect(() => {
    const t = setInterval(() => useApps.getState().sweep(), 10 * 60_000);
    return () => clearInterval(t);
  }, []);
  const shown = useApps(s => s.active),
    launcher = useApps(s => s.launcher) && !blocked,
    app = !blocked && !!shown;
  // the left drawer: folded when an app asking for room shows in a narrow panel (registry.ts foldChatBelow)
  const [leftOpen, setLeftOpen] = useLeftDrawer(app ? shown : null);
  useBodyClasses({
    activity: inRoom ? act : undefined,
    app,
    launcher,
    room: inRoom,
    left: leftOpen,
    right: rightOpen,
    blocked,
    first,
  });
  useShellEscape(
    {
      codeModal: !!codeModal,
      closeCode: () => setCodeModal(null),
      right: rightOpen,
      closeRight: () => setRightOpen(false),
    },
    EMBED,
  );
  useVoteOpensChat(app ? 'app' : act, () => {
    setLeftOpen(true);
    setLeftTab('chat');
  });
  // a text inserted in the chat from an app (insert.ts): the chat's drawer opens on its Chat tab, unless it is the stage
  const showChat = useEffectEvent(() => {
    if (!app && act === 'chat') return;
    setLeftOpen(true);
    setLeftTab('chat');
  });
  useEffect(() => onChatShow(() => showChat()), []);

  // the chat's new messages: on the drawer's button while it is closed, on its Chat tab while it is open on another tab
  const badge = useUnreadChat(blocked || chatSeen(act === 'chat' && !app, leftOpen, leftTab), act !== 'chat' || app);
  const unread = unreadPlaces(badge, leftOpen);
  // the room needs me while I'm in an app: a red dot on the Salon bubble
  const call = useRoomCall(app, badge.count > 0 && badge.tone === 'accent');
  useIconSeen(); // and the extension icon's badge: the panel open is « seen »
  useSoundSetup(); // the sound's settings and the sites' frames (openspec add-sound-player)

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
        rail={blocked ? null : { call }}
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
          open={leftOpen}
          onClose={() => setLeftOpen(false)}
          blocked={blocked}
          unread={unread.tab}
          app={app}
        />
        <Stage
          welcomeCode={welcomeCode}
          blocked={blocked}
          app={app}
          launcher={launcher}
          onCode={mode => setCodeModal({ first: true, start: mode })}
          onRooms={() => openSettings('extension')}
        />
        <SettingsDrawer
          open={rightOpen}
          tab={tab}
          onTab={setTab}
          onClose={() => setRightOpen(false)}
          first={first}
          onCode={() => setCodeModal({ first: false, start: null })}
        />
        <DocReaderHost />
        <ImageViewer />
      </div>
      <ChatVideoHost />
      {notice && <NoticeModal notice={notice} />}
      <AppDialogs />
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
