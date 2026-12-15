// The connection to the server (openspec: realtime-sync): Socket.IO with my code in `auth`, reconnection from 0.5 s to
// 10 s, the room joined again after each reconnection (room-session.ts: full state), events applied in order. What
// speaks over it is request.ts, a picture sent is upload.ts.
import { io } from 'socket.io-client';
import { PROTOCOL_VERSION, type ConnectRefusal, type FatalReason } from '@slopesque/shared';
import { emitProposal } from './proposal-live';
import { join } from './room-session';
import { currentSocket, setSocket, type ServerSocket } from './socket';
import { useStore } from './store';
import { EXT_VERSION } from './version';
import { playEffect } from '../fx';
import { mergeChat } from '../lib/chat-cache';

const FATAL: FatalReason[] = ['protocol', 'outdated', 'code', 'retired', 'replaced'];
/** The refusal's reason when it ends the connection for good, else null. */
const fatalOf = (reason: ConnectRefusal['reason'] | undefined) => FATAL.find(f => f === reason) ?? null;

export function connect() {
  const { device, set } = useStore.getState();
  currentSocket()?.close();
  if (!device.code) return;
  set({ conn: 'connecting', fatal: null });
  const s: ServerSocket = io(device.server, {
    auth: { code: device.code, protocol: PROTOCOL_VERSION, version: EXT_VERSION },
    transports: ['websocket'],
    reconnectionDelay: 500,
    reconnectionDelayMax: 10_000,
    timeout: 8000,
  });
  setSocket(s);
  s.on('hello', async h => {
    set({
      account: h.account,
      insecure: h.insecure,
      clockSkew: h.serverTime - Date.now(),
      versions: h.server,
      books: h.books,
    });
    const key = useStore.getState().device.roomKey;
    if (key) await join(key, true); // « Reconnexion… » stays until the room is joined again (nothing sent before)
    set({ conn: 'ok' });
  });
  s.on('connect_error', e => {
    const refusal: ConnectRefusal | undefined = e.data; // none: the server unreachable
    const reason = refusal?.reason,
      fatal = fatalOf(reason);
    if (refusal?.downloadUrl)
      set({
        versions: {
          version: refusal.version ?? '?',
          protocol: refusal.protocol ?? 1, // unsaid: the published 0.1.0 server, protocol 1, the only one without it
          minExtension: refusal.minExtension ?? '?',
          downloadUrl: refusal.downloadUrl,
        },
      }); // where to update, or the server that is behind
    if (fatal) {
      s.close(); // no retry on its own: the page says why (« Réessayer » there tries once)
      set({ conn: 'idle', fatal });
      return;
    }
    if (reason === 'limited') set({ fatal: 'limited' });
    const st = useStore.getState();
    set({
      conn: st.account ? 'reconnecting' : 'offline',
      roomStatus: st.room ? st.roomStatus : st.device.roomKey ? 'offline' : st.roomStatus,
    });
  });
  s.on('disconnect', () => {
    if (useStore.getState().conn === 'ok') set({ conn: 'reconnecting' });
  });
  s.on('fatal', f => {
    s.close();
    set({ conn: 'idle', fatal: f.reason });
  });
  s.on('event', e => {
    if (useStore.getState().apply(e) === 'gap') void join(useStore.getState().device.roomKey, true);
  });
  s.on('effect', e => playEffect(e, () => useStore.getState().room)); // /effet: played at once, not kept
  s.on('proposal', emitProposal); // the Propositions app's live list, not kept either
  s.on('room-gone', () => set({ room: null, roomStatus: 'unknown' }));
  s.on('state', st => {
    const had = useStore.getState().room;
    set({
      room: { ...st, chat: mergeChat(had?.room.key === st.room.key ? had.chat : null, st.chat) },
      roomStatus: 'ok',
    });
  }); // the console changed the room: its full state again
}

/** Lets go of the server: no connection, and not reconnecting on its own. */
export function disconnect() {
  currentSocket()?.close();
  setSocket(null);
  useStore.getState().set({ conn: 'idle' });
}

export { request } from './request';
