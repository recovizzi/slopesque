// The connection to the server (openspec: realtime-sync): Socket.IO with my code in `auth`, reconnection from 0.5 s to
// 10 s, the room joined again after each reconnection (room-session.ts: full state), events applied in order. What
// speaks over it is request.ts, a picture sent is upload.ts.
import { io } from 'socket.io-client';
import {
  PROTOCOL_VERSION,
  type EffectView,
  type ProposalEvent,
  type FatalReason,
  type ServerVersions,
  type Hello,
  type RoomState,
  type SequencedEvent,
} from '@slopesque/shared';
import { emitProposal } from './proposal-live';
import { join } from './room-session';
import { currentSocket, setSocket } from './socket';
import { useStore } from './store';
import { EXT_VERSION } from './version';
import { playEffect } from '../fx';
import { mergeChat } from '../lib/chat-cache';

const FATAL: FatalReason[] = ['protocol', 'outdated', 'code', 'retired', 'replaced'];

export function connect() {
  const { device, set } = useStore.getState();
  currentSocket()?.close();
  if (!device.code) return;
  set({ conn: 'connecting', fatal: null });
  const s = io(device.server, {
    auth: { code: device.code, protocol: PROTOCOL_VERSION, version: EXT_VERSION },
    transports: ['websocket'],
    reconnectionDelay: 500,
    reconnectionDelayMax: 10_000,
    timeout: 8000,
  });
  setSocket(s);
  s.on('hello', async (h: Hello) => {
    set({ account: h.account, insecure: h.insecure, clockSkew: h.serverTime - Date.now(), versions: h.server });
    const key = useStore.getState().device.roomKey;
    if (key) await join(key, true); // « Reconnexion… » stays until the room is joined again (nothing sent before)
    set({ conn: 'ok' });
  });
  s.on('connect_error', (e: Error & { data?: { reason?: FatalReason } & Partial<ServerVersions> }) => {
    const reason = e.data?.reason;
    if (e.data?.downloadUrl)
      set({
        versions: {
          version: e.data.version ?? '?',
          protocol: e.data.protocol ?? 1, // unsaid: the published 0.1.0 server, protocol 1, the only one without it
          minExtension: e.data.minExtension ?? '?',
          downloadUrl: e.data.downloadUrl,
        },
      }); // where to update, or the server that is behind
    if (reason && FATAL.includes(reason)) {
      s.close(); // no retry on its own: the page says why (« Réessayer » there tries once)
      set({ conn: 'idle', fatal: reason });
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
  s.on('fatal', (f: { reason: FatalReason }) => {
    s.close();
    set({ conn: 'idle', fatal: f.reason });
  });
  s.on('event', (e: SequencedEvent) => {
    if (useStore.getState().apply(e) === 'gap') void join(useStore.getState().device.roomKey, true);
  });
  s.on('effect', (e: EffectView) => playEffect(e, () => useStore.getState().room)); // /effet: played at once, not kept
  s.on('proposal', (e: ProposalEvent) => emitProposal(e)); // the Propositions app's live list, not kept either
  s.on('room-gone', () => set({ room: null, roomStatus: 'unknown' }));
  s.on('state', (st: RoomState) => {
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
