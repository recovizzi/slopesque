// The stage: the activity of the room (the chat, the Demi-disque, the Sondage, the Roulette, the cards, Low Tide), or
// a page instead of it — the first launch, a refused code, a server down, a room that can't be entered; or a personal
// app (openspec add-personal-apps): the room's activity then stays mounted, hidden (`.room-stage`), but for the Chat,
// in the left drawer meanwhile; the open apps stay mounted too (AppsStage), and the launcher goes over it all.
import { useStore } from './store';
import { FatalPage } from './pages/FatalPage';
import { OfflinePage } from './pages/OfflinePage';
import { PageCard, Note, ScrollArea } from '../design';
import type { CodeMode } from '../features/account/model';
import { Welcome } from '../features/account/Welcome';
import { CardsStage } from '../features/cards/CardsStage';
import { Chat } from '../features/chat/Chat';
import { DiskStage } from '../features/disk/DiskStage';
import { PollStage, WheelStage } from '../features/poll/PollWheel';
import { RoomPage } from '../features/rooms/RoomPage';
import { WebStage } from '../features/web/WebStage';
import { AppsStage } from '../features/apps/AppsStage';
import { Launcher } from '../features/apps/Launcher';

interface StageProps {
  /** The code drawn at the first launch (kept only after « Continuer »). */
  welcomeCode: string;
  blocked: boolean;
  /** A personal app is shown (the room's activity hidden, the chat in the left drawer). */
  app: boolean;
  /** The apps' launcher is open. */
  launcher: boolean;
  /** The window to change my code, opened on a way (the first launch, a refused code). */
  onCode: (mode: CodeMode) => void;
  /** Extension → Salons. */
  onRooms: () => void;
  /** Partie (Low Tide's address). */
  onGameSettings: () => void;
}

/** What replaces the room, if anything. */
function Page({ welcomeCode, onCode, onRooms }: Pick<StageProps, 'welcomeCode' | 'onCode' | 'onRooms'>) {
  const { device, fatal, conn, account, room, roomStatus } = useStore();
  if (!device.code) return <Welcome code={welcomeCode} onChange={onCode} />;
  if (fatal) return <FatalPage onCode={onCode} />;
  if (!account && conn === 'offline') return <OfflinePage />;
  if (!account)
    return (
      <PageCard>
        <Note>Connexion au serveur…</Note>
      </PageCard>
    );
  if (roomStatus !== 'ok' || !room)
    return <RoomPage status={roomStatus === 'ok' ? 'loading' : roomStatus} onList={onRooms} />;
  return null;
}

export function Stage({ blocked, app, launcher, onGameSettings, ...page }: StageProps) {
  const act = useStore(s => s.room?.activity.activity ?? 'chat');
  const on = (a: string) => !blocked && act === a;
  return (
    <ScrollArea as="main" className="stage-scroll" viewClassName="stage">
      <ScrollArea className="room-page" viewClassName="room-page-view">
        <Page {...page} />
      </ScrollArea>
      <div className="room-stage">
        <div className="chat-stage">{on('chat') && !app && <Chat stage />}</div>
        {on('disk') && <DiskStage />}
        {on('poll') && <PollStage />}
        {on('wheel') && <WheelStage />}
        {on('cards') && <CardsStage />}
        {on('lowtide') && <WebStage onSettings={onGameSettings} />}
      </div>
      <AppsStage />
      {launcher && !blocked && <Launcher />}
    </ScrollArea>
  );
}
