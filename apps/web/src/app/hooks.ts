// The shell's behaviours (App.tsx): the theme, the classes on <body> that the CSS lays the panel out with, Escape,
// the chat opened on a vote that starts outside the Chat activity, the chat's unread count on the drawer's button, the
// last message seen for the extension icon's badge; and the server's time, for every feature.
import { ACTIVITY_NAMES } from '@slopesque/shared';
import { useEffect, useEffectEvent, useRef, useState, useSyncExternalStore } from 'react';
import { useNow, useMedia } from '../design';
import { setPickerCustom, setPickerTheme } from '../features/pickers/emoji/picker';
import { loadCodes } from '../lib/emoji';
import { roomCall } from '../features/apps/room-info';
import { openVote } from '../lib/message-data';
import type { Device } from '../lib/device';
import { closePanel } from '../lib/ext';
import { markIconSeen } from '../lib/icon-seen';
import { away, onAway } from '../lib/panel-shown';
import { lastMessageId, NO_BADGE, unreadBadge, unreadTally } from '../lib/unread';
import { useCustomEmoji } from './session';
import { useStore } from './store';

/** The server's time − this device's (ms), measured at the handshake: for a piece that keeps its own time (a
 *  `<Countdown skew>`, the wheel's needle drawn each frame). */
export const useClockSkew = () => useStore(s => s.clockSkew);

/** The server's time (this device's clock corrected by the skew), refreshed every `every` ms while `on`: the time
 *  left of a round, a poll, a vote is the server's deadline minus this. */
export function useServerNow(every = 1000, on = true) {
  return useNow(every, on) + useClockSkew();
}

/** The device's theme: the page's, and the emoji picker's (a web component, which reads its own class). « System »
 *  follows the system's light or dark mode as it changes. */
export function useTheme(theme: Device['theme']) {
  const systemDark = useMedia('(prefers-color-scheme: dark)');
  const dark = theme === 'dark' || (theme === 'auto' && systemDark);
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    setPickerTheme(dark);
  }, [theme, dark]);
}

/** The emoji of the room, ready for every picker (the chat's field, the documents, the proposals, the polls) once the
 *  room is entered, whichever piece is shown: the codes of the standard emoji (fetched once) and the room's custom ones. */
export function useRoomEmojiReady(inRoom: boolean) {
  const custom = useCustomEmoji();
  useEffect(() => {
    if (inRoom) void loadCodes();
  }, [inRoom]);
  useEffect(() => setPickerCustom(custom), [custom]);
}

/** The classes on <body>: the activity (`activity-<key>`, its stage), a personal app shown, the apps' launcher open, the drawers open, a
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
    const b = document.body.classList,
      shown = o.room ? o.activity : 'chat'; // out of a room: the chat's
    for (const k of Object.keys(ACTIVITY_NAMES)) b.toggle(`activity-${k}`, shown === k);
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
    else if (embed) closePanel();
  });
  // on `window`, after the document: every layered piece of the design library (useEscape) and the features' own
  // menus have taken the key by then and marked it handled; what is left is the panel's
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      onEscape();
    };
    addEventListener('keydown', k);
    return () => removeEventListener('keydown', k);
  }, []);
}

/** A vote starts outside the Chat activity: the chat opens on it (the left drawer). */
export function useVoteOpensChat(activity: string, openChat: () => void) {
  const open = useStore(s => (s.room ? openVote(s.room.chat.messages)?.id : undefined) ?? 0);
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
  // the chat's own parts, not the room: a card played or a wheel turned does not render the shell
  const messages = useStore(s => s.room?.chat.messages),
    me = useStore(s => s.room?.me),
    key = useStore(s => s.room?.room.key ?? ''),
    mode = useStore(s => s.device.notify);
  const last = lastMessageId(messages ?? []);
  const [mark, setMark] = useState({ key, since: last });
  // adjusted while rendering (not in an effect): the mark follows the chat while it is seen, and a new room starts seen
  if (mark.key !== key || (seen && mark.since !== last)) setMark({ key, since: last });
  if (seen || !messages || me === undefined || mark.key !== key) return NO_BADGE;
  return unreadBadge(unreadTally(messages, me, mark.since), mode, inGame);
}

/** Why the room needs me while I'm in an app (features/apps/room-info.ts roomCall): « à toi de jouer », « un vote
 *  t'attend », « on te mentionne » (`mentioned`: the chat's badge says so); null outside an app. A phrase, so the
 *  shell renders when it changes, not at each event of the room. */
export function useRoomCall(app: boolean, mentioned: boolean) {
  return useStore(s => (app && s.room ? roomCall(s.room, mentioned) : null));
}

/** The extension icon's badge counts from what the panel showed last (openspec add-unread-badge, « Bulle de l'icône »):
 *  while the panel is open, visible and in its room, the room's last message is written as seen (lib/icon-seen.ts) —
 *  not while its tab is hidden (it stays connected 30 s), nor while the panel is hidden, kept alive by its sound
 *  (keep-panel-alive: as closed), nor before the room is joined. */
export function useIconSeen() {
  const key = useStore(s => (s.conn === 'ok' && s.roomStatus === 'ok' ? (s.room?.room.key ?? '') : '')),
    last = useStore(s => lastMessageId(s.room?.chat.messages ?? []));
  const visible = useSyncExternalStore(onAway, () => !away());
  useEffect(() => {
    if (key && visible) markIconSeen(key, last);
  }, [key, last, visible]);
}
