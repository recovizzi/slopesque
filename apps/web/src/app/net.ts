// The connection to the server (openspec: realtime-sync): Socket.IO with my code in `auth`, reconnection from 0.5 s to
// 10 s, the room joined again after each reconnection (full state), events applied in order.
import { io, type Socket } from 'socket.io-client';
import {
  PROTOCOL_VERSION,
  type Ack,
  type UploadResult,
  type EffectView,
  type ProposalEvent,
  type FatalReason,
  type ServerVersions,
  type GifRef,
  type Hello,
  type Intent,
  type IntentArgs,
  type IntentName,
  type IntentResults,
  type RoomState,
  type SequencedEvent,
} from '@slopesque/shared';
import { emitProposal } from './proposal-live';
import { useStore } from './store';
import { EXT_VERSION } from './version';
import { playEffect } from '../fx';
import { loadChat, mergeChat, saveChat } from '../lib/chat-cache';
import { fits, heavyAsItIs, heavyRefusal, reduceImage, refusal, sniffFile } from '../lib/image-file';

let socket: Socket | null = null;
const FATAL: FatalReason[] = ['protocol', 'outdated', 'code', 'retired', 'replaced'];

export function connect() {
  const { device, set } = useStore.getState();
  socket?.close();
  if (!device.code) return;
  set({ conn: 'connecting', fatal: null });
  const s = io(device.server, {
    auth: { code: device.code, protocol: PROTOCOL_VERSION, version: EXT_VERSION },
    transports: ['websocket'],
    reconnectionDelay: 500,
    reconnectionDelayMax: 10_000,
    timeout: 8000,
  });
  socket = s;
  s.on('hello', async (h: Hello) => {
    set({ account: h.account, insecure: h.insecure, clockSkew: h.serverTime - Date.now(), versions: h.server });
    const key = useStore.getState().device.roomKey;
    if (key) await join(key, true); // « Reconnexion… » stays until the room is joined again (nothing sent before)
    set({ conn: 'ok' });
  });
  s.on('connect_error', (e: Error & { data?: { reason?: FatalReason } & Partial<ServerVersions> }) => {
    const reason = e.data?.reason;
    if (e.data?.download)
      set({
        versions: {
          version: e.data.version ?? '?',
          protocol: e.data.protocol ?? 1, // unsaid: the published 0.1.0 server, protocol 1, the only one without it
          minExtension: e.data.minExtension ?? '?',
          download: e.data.download,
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
  s.on('fx', (e: EffectView) => playEffect(e)); // /effet: played at once, not kept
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

export function disconnect() {
  socket?.close();
  socket = null;
}

/** An intent, its body typed by the protocol (every field it requires), and its answer. */
export async function request<N extends IntentName>(name: N, ...[body]: IntentArgs<N>): Promise<Ack<IntentResults[N]>> {
  if (!socket?.connected) return { ok: false, error: 'Pas de connexion au serveur.' };
  try {
    return await socket.timeout(10_000).emitWithAck(name, body ?? {});
  } catch {
    return { ok: false, error: 'Le serveur ne répond pas.' };
  }
}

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
      v = r.value as RoomState;
    st.set({ room: { ...v, chat: mergeChat(had, v.chat) }, roomStatus: 'ok' });
    const acc = st.account;
    if (acc?.rooms.some(x => x.key === key && x.pending)) {
      // an admin created it since: no longer pending
      const rooms = acc.rooms.map(x => (x.key === key ? { ...x, pending: false } : x));
      st.set({ account: { ...acc, rooms } });
      void request('rooms:save', { rooms });
    }
    return;
  }
  const pending = useStore.getState().account?.rooms.find(x => x.key === key)?.pending;
  useStore
    .getState()
    .set({ room: null, roomStatus: r.error === 'unknown' ? (pending ? 'pending' : 'unknown') : 'offline' });
}

/** HTTP, before any connection: does an account have this code? */
export async function checkCode(
  server: string,
  code: string,
  resume = false,
): Promise<Ack<IntentResults['account:find']>> {
  try {
    const r = await fetch(`${server.replace(/\/+$/, '')}/api/account/check`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ code, resume }),
      signal: AbortSignal.timeout(8000),
    });
    return await r.json();
  } catch {
    return { ok: false, error: `Serveur injoignable : ${server}` };
  }
}

/** What a picture sent is for (the server's usages: its format, its bucket, its life). */
export type UploadUsage = Intent<'media:ticket'>['usage'];
/** Sends a picture: its format read from its bytes (refused by name), a still picture above 4096 px reduced and one
 *  above 50 MB compressed on the device (lib/image-file.ts; refused for its weight when it can't be), a ticket over the WebSocket, then the file as the body of POST /api/media (the server converts
 *  it for its usage and keeps one copy per file). */
export async function upload(usage: UploadUsage, file: Blob): Promise<UploadResult> {
  const sniffed = await sniffFile(file);
  const refused = refusal(sniffed);
  if (refused) return { ok: false, error: refused };
  const asItIs = heavyAsItIs(file, sniffed);
  if (asItIs) return { ok: false, error: asItIs };
  const body = await reduceImage(file, sniffed); // reduced, compressed past the limit (update-image-formats)
  if (!fits(body)) return { ok: false, error: heavyRefusal(file.size) };
  const t = await request('media:ticket', { usage });
  if (!t.ok) return t;
  return postMedia(t.value, body);
}

/** The file sent with its upload ticket (media:ticket, decks:ticket): the server's answer. */
export async function postMedia(t: { ticket: string; url: string }, body: Blob): Promise<UploadResult> {
  try {
    const r = await fetch(t.url, {
      method: 'POST',
      headers: { 'x-ticket': t.ticket, 'content-type': body.type || 'application/octet-stream' },
      body,
    });
    return await r.json();
  } catch {
    return { ok: false, error: 'Envoi impossible : le serveur ne répond pas.' };
  }
}

/** The GIF window's source: our server; a search's next pages stay with the provider of its first page. */
export class ServerGifs {
  requests = 0;
  private provider: string | null = null;
  private cursor = 0; // the server's cursor of the next page (a provider's page, or more: KLIPY with ads fills its pages)
  async trending(page: number) {
    return this.get('gif:trending', { page });
  }
  async search(q: string, page: number) {
    return this.get('gif:search', { q, page });
  }
  private async get(name: 'gif:search' | 'gif:trending', body: { page: number; q?: string }) {
    if (body.page === 0) {
      this.provider = null;
      this.cursor = 0;
    }
    this.requests++;
    const r = await request(name, { ...body, page: this.cursor, provider: this.provider });
    if (!r.ok) return { items: [], hasNext: false, provider: null, error: 'down' as const };
    this.provider = r.value.provider;
    this.cursor = r.value.next ?? this.cursor;
    return { items: r.value.items, hasNext: r.value.next !== null, provider: r.value.provider, error: r.value.error };
  }
}

// the room's chat kept on this device (a second after it changed): the next opening only asks for what follows
let saving = 0;
useStore.subscribe((st, prev) => {
  if (!st.room || !st.account || st.room.chat === prev.room?.chat) return;
  clearTimeout(saving);
  saving = window.setTimeout(() => {
    const s = useStore.getState();
    if (s.room && s.account) saveChat(s.device.server, s.room.room.key, s.account.id, s.room.chat);
  }, 1000);
});

/** A GIF into my favourites, or out (kept with my account, 500 at most). */
export function toggleGifFavorite(g: GifRef) {
  const st = useStore.getState(),
    acc = st.account;
  if (!acc) return;
  const list = acc.gifFavorites ?? [],
    on = list.some(x => x.id === g.id);
  const next = on ? list.filter(x => x.id !== g.id) : [g, ...list].slice(0, 200); // the server keeps 200
  st.set({ account: { ...acc, gifFavorites: next } });
  void request('gif:favorites', { favorites: next });
}
