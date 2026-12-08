// The panel's header: the players' drawer (its button counts the chat's new messages while it is closed — open on
// another tab, its Chat tab does: openspec add-unread-badge), the logo (its place taken by the sound's player while the
// extension plays: features/sound, openspec add-sound-player), the bubbles of the room and the personal apps
// (features/apps/Rail.tsx, openspec add-personal-apps), the connection's state (reconnecting, not encrypted), the
// room's key, my avatar (Profil and settings), the close button of the embedded panel. On a narrow panel, the brand gives way to the reconnection's
// badge, cut with « … » if still too long: the key, the avatar and the close button stay whole (shell.css; openspec
// refactor-architecture, ui-library « Aucun débordement horizontal à 360 px »).
import { useStore } from './store';
import { APP_NAME } from './version';
import { Avatar, Badge, cls, IconButton } from '../design';
import { closePanel } from '../lib/ext';
import type { UnreadBadge } from '../lib/unread';
import { Rail } from '../features/apps/Rail';
import { activityIcon, roomTip } from '../features/apps/room-info';
import { KeyBadge } from '../features/rooms/KeyBadge';
import { SoundSlot } from '../features/sound/SoundSlot';

/** The logo: a speech bubble holding four tiles, the same colours in both themes. */
const Logo = () => (
  <svg className="brand-logo" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
    <path
      d="M7 2h10a5 5 0 0 1 5 5v7a5 5 0 0 1-5 5H9.5L4 22.5l1.2-4.4A5 5 0 0 1 2 14V7a5 5 0 0 1 5-5Z"
      fill="var(--accent)"
    />
    <rect x="6" y="5.5" width="5.5" height="5" rx="1.5" className="logo-yellow" />
    <rect x="12.5" y="5.5" width="5.5" height="5" rx="1.5" className="logo-red" />
    <rect x="6" y="11.5" width="5.5" height="5" rx="1.5" className="logo-green" />
    <rect x="12.5" y="11.5" width="5.5" height="5" rx="1.5" className="logo-blue" />
  </svg>
);

interface HeaderProps {
  /** The first launch: no room, no settings yet. */
  first: boolean;
  embed: boolean;
  /** The chat's messages arrived while its drawer was closed (useUnreadChat, unreadPlaces): a Counter on its button,
   *  red, blue when one mentions me; none while the drawer is open (its Chat tab counts them). */
  unread: UnreadBadge;
  /** The bubbles of the room and the apps (a room entered), and why the room needs me while I'm in an app. */
  rail?: { call: string | null } | null;
  onPlayers: () => void;
  onProfile: () => void;
}

export function Header({ first, embed, unread, rail, onPlayers, onProfile }: HeaderProps) {
  const server = useStore(s => s.device.server),
    roomKey = useStore(s => s.device.roomKey),
    conn = useStore(s => s.conn),
    insecure = useStore(s => s.insecure),
    account = useStore(s => s.account),
    inRoom = useStore(s => !!s.room),
    me = useStore(s => (s.room && s.account ? s.room.members.find(m => m.id === s.account!.id) : null)),
    railIcon = useStore(s => activityIcon(s.room)),
    railTip = useStore(s => (s.room ? roomTip(s.room, rail?.call ?? null) : ''));
  const railed = !!rail && inRoom; // the apps' bubbles in the header: a narrow panel keeps the logo, the key's icon
  return (
    <header className={cls('bar', railed && 'is-railed', conn === 'reconnecting' && 'is-reconnecting')}>
      <IconButton
        icon="sidebar"
        label="Joueurs"
        count={unread.count}
        countLabel={unread.label}
        countTone={unread.tone}
        onClick={onPlayers}
      />
      <SoundSlot
        brand={
          <div className="brand">
            <Logo />
            <span className="brand-name">{APP_NAME}</span>
          </div>
        }
      />
      {railed && <Rail roomIcon={railIcon} roomTip={railTip} roomCall={rail.call} />}
      {conn === 'reconnecting' && (
        <Badge tone="wait" className="conn-state" role="status">
          Reconnexion…
        </Badge>
      )}
      {insecure && (
        <Badge
          tone="insecure"
          icon="lock"
          className="conn-insecure"
          title={`${server} : le code et les messages circulent en clair`}
        >
          <span className="conn-text">Connexion non chiffrée</span>
        </Badge>
      )}
      <div className="bar-spacer" />
      {!first && (
        <div className="header-tools">
          {roomKey && <KeyBadge k={roomKey} compact={railed} />}
          {account && (
            <Avatar
              name={account.name}
              hue={me?.hue ?? account.hue ?? 222}
              photo={me?.photo}
              size="md"
              onClick={onProfile}
              title={`${account.name} — profil et paramètres`}
              label="Profil et paramètres"
            />
          )}
        </div>
      )}
      {embed && <IconButton icon="close" label="Fermer" onClick={closePanel} />}
    </header>
  );
}
