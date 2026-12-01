// The shell's behaviours (App.tsx): the theme, the classes on <body> that the CSS lays the panel out with, Escape,
// the chat opened on a vote that starts outside the Chat activity, the chat's unread count on the drawer's button, the
// last message seen for the extension icon's badge; and the server's time, for every feature.
import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from 'react';
import type { RoomState } from '@slopesque/shared';
import { useNow } from '../design';
import { setPickerTheme } from '../features/chat/emoji/picker';
import type { Device } from '../lib/device';
import { markIconSeen } from '../lib/icon-seen';
import { lastMessageId, NO_BADGE, unreadBadge, unreadTally } from '../lib/unread';
import { useStore } from './store';

/** The server's time − this device's (ms), measured at the handshake: for a piece that keeps its own time (a
 *  `<Countdown skew>`, the wheel's needle drawn each frame). */
export const useClockSkew = () => useStore(s => s.clockSkew);

/** The server's time (this device's clock corrected by the skew), refreshed every `every` ms while `on`: the time
 *  left of a round, a poll, a vote is the server's deadline minus this. */
export function useServerNow(every = 1000, on = true) {
  return useNow(every, on) + useClockSkew();
}

/** The device's theme: the page's, and the emoji picker's (a web component, which reads its own class). */
export function useTheme(theme: Device['theme']) {
  const dark = theme === 'dark' || (theme === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    setPickerTheme(dark);
  }, [theme, dark]);
}

/** The classes on <body>: the activity (its stage), a personal app shown, the apps' launcher open, the drawers open, a
 *  room that can't be entered, the first launch. */
export function useBodyClasses(o: {
  activity?: string;
  app: boolean;
  launcher: boolean;
  room: boolean;
  left: boolean;
  right: boolean;
  blocked: boolean;
  first: boolean;
}) {
  useEffect(() => {
    const b = document.body.classList;
    b.toggle('activity-chat', !o.room || o.activity === 'chat');
    b.toggle('activity-poll', o.activity === 'poll');
    b.toggle('activity-wheel', o.activity === 'wheel');
    b.toggle('activity-cards', o.activity === 'cards');
    b.toggle('activity-web', o.activity === 'lowtide');
    b.toggle('app-on', o.app);
    b.toggle('launcher-open', o.launcher);
    b.toggle('left-open', o.left);
    b.toggle('right-open', o.right);
    b.toggle('room-blocked', o.blocked);
    b.toggle('is-welcome', o.first);
  }, [o.activity, o.app, o.launcher, o.room, o.left, o.right, o.blocked, o.first]);
}

/** Escape, when no window above handled it: the code window, else the settings, else the panel itself (embedded). */
export function useShellEscape(
  steps: { codeModal: boolean; closeCode: () => void; right: boolean; closeRight: () => void },
  embed: boolean,
) {
  const { codeModal, closeCode, right, closeRight } = steps;
  const onEscape = useEffectEvent(() => {
    if (codeModal) closeCode();
    else if (right) closeRight();
    else if (embed) parent.postMessage({ scd: 'close' }, '*');
  });
  // listened to again when the code window or the settings open or close (listeners on `window` run in the order
  // they were added: the windows opened before stay ahead)
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      onEscape();
    };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, [codeModal, right]);
}

/** A vote starts outside the Chat activity: the chat opens on it (the left drawer). */
export function useVoteOpensChat(room: RoomState | null, activity: string, openChat: () => void) {
  const open =
    room?.chat.messages.findLast(m => m.kind === 'vote' && !(m.data?.vote as { result?: string } | undefined)?.result)
      ?.id ?? 0;
  const seen = useRef(0);
  const onVote = useEffectEvent(openChat);
  useEffect(() => {
    if (!open || open === seen.current) return;
    seen.current = open;
    if (activity !== 'chat') onVote();
  }, [open, activity]);
}

/** The players' messages I haven't seen (openspec add-unread-badge), as the drawer's button or its Chat tab shows them
 *  under the device's setting (the shared rule: their number, blue when one mentions me; `inGame`, the room's activity
 *  not the Chat, for « Hors jeux »): no badge while the chat is `seen` (lib/unread.ts, chatSeen: the drawer open on
 *  its Chat tab, or the Chat activity: the chat is the page). The last message seen is kept while it is, per room
 *  (another room's messages never count). */
export function useUnreadChat(seen: boolean, inGame: boolean) {
  const room = useStore(s => s.room),
    mode = useStore(s => s.device.notify);
  const key = room?.room.key ?? '',
    last = lastMessageId(room?.chat.messages ?? []);
  const [mark, setMark] = useState({ key, since: last });
  // adjusted while rendering (not in an effect): the mark follows the chat while it is seen, and a new room starts seen
  if (mark.key !== key || (seen && mark.since !== last)) setMark({ key, since: last });
  if (seen || !room || mark.key !== key) return NO_BADGE;
  return unreadBadge(unreadTally(room.chat.messages, room.me, mark.since), mode, inGame);
}

const onVisibility = (changed: () => void) => {
  document.addEventListener('visibilitychange', changed);
  return () => document.removeEventListener('visibilitychange', changed);
};

/** The extension icon's badge counts from what the panel showed last (openspec add-unread-badge, « Bulle de l'icône »):
 *  while the panel is open, visible and in its room, the room's last message is written as seen (lib/icon-seen.ts) —
 *  not while its tab is hidden (it stays connected 30 s), nor before the room is joined. */
export function useIconSeen() {
  const key = useStore(s => (s.conn === 'ok' && s.roomStatus === 'ok' ? (s.room?.room.key ?? '') : '')),
    last = useStore(s => lastMessageId(s.room?.chat.messages ?? []));
  const visible = useSyncExternalStore(onVisibility, () => !document.hidden);
  useEffect(() => {
    if (key && visible) markIconSeen(key, last);
  }, [key, last, visible]);
}
