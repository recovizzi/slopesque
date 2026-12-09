// The room I'm in, as the connection (net.ts) keeps it: entering it (and again after a reconnection or a gap), and
// the chat kept on this device for the next opening.
import { ROOM_UNKNOWN } from '@slopesque/shared';
import { useStore } from './store';
import { request } from './request';
import { loadChat, mergeChat, saveChat } from '../lib/chat-cache';

/** Enters a room (or again after a reconnection or a gap): its full state, or why not. */
export async function join(key: string, again = false) {
  const st = useStore.getState();
  if (!again) st.set({ roomStatus: 'loading', room: null });
  st.setDevice({ roomKey: key });
  // the messages this panel or this device already has: only what follows is asked
  const cur = useStore.getState().room,
    me = useStore.getState().account?.id ?? '',
    server = useStore.getState().device.server;
  const had = cur?.room.key === key ? cur.chat : loadChat(server, key, me);
  const r = await request('room:join', { key, after: had?.messages.at(-1)?.id ?? null });
  if (useStore.getState().device.roomKey !== key) return; // another room asked since
  if (r.ok) {
    const st = useStore.getState(),
      v = r.value;
    st.set({ room: { ...v, chat: mergeChat(had, v.chat) }, roomStatus: 'ok' });
    const acc = st.account;
    if (acc?.rooms.some(x => x.key === key && x.pending)) {
      // an admin created it since: no longer pending
      const rooms = acc.rooms.map(x => (x.key === key ? { ...x, pending: false } : x));
      st.setAccount({ ...acc, rooms });
      void request('account:set-rooms', { rooms });
    }
    return;
  }
  const pending = useStore.getState().account?.rooms.find(x => x.key === key)?.pending;
  useStore
    .getState()
    .set({ room: null, roomStatus: r.error === ROOM_UNKNOWN ? (pending ? 'pending' : 'unknown') : 'offline' });
}

/** The room's chat kept on this device (a second after it changed): the next opening only asks for what follows. The
 *  returned function stops it. */
export function keepChatOnDevice(): () => void {
  let saving = 0;
  const stop = useStore.subscribe((st, prev) => {
    if (!st.room || !st.account || st.room.chat === prev.room?.chat) return;
    clearTimeout(saving);
    saving = window.setTimeout(() => {
      const s = useStore.getState();
      if (s.room && s.account) saveChat(s.device.server, s.room.room.key, s.account.id, s.room.chat);
    }, 1000);
  });
  return () => {
    clearTimeout(saving);
    stop();
  };
}
