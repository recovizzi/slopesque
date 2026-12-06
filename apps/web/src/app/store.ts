// The app's state: the device's settings, the connection, my account, the room I'm in (its full state, then the
// numbered events applied in order; a gap asks for the full state again).
import { create } from 'zustand';
import type {
  AccountView,
  ChatPage,
  FatalReason,
  MemberView,
  MessageView,
  RoomState,
  SequencedEvent,
  ServerVersions,
} from '@slopesque/shared';
import type { ToastItem } from '../design';
import { saveDevice, type Device } from '../lib/device';

type Conn = 'idle' | 'connecting' | 'ok' | 'reconnecting' | 'offline';
/** The picture the image viewer shows (openspec: add-image-viewer): its room, its message and which of its pictures
 *  (its own, its link preview's, or a document's n-th: `doc:n`); `leaving` while it fades out. */
export interface ViewerTarget {
  room: string;
  id: number;
  part: 'media' | 'preview' | `doc:${number}`;
  leaving: boolean;
}
/** Why the room isn't shown: loading, no room chosen, pending (an admin must create it), unknown key, server down. */
export type RoomStatus = 'none' | 'loading' | 'ok' | 'pending' | 'unknown' | 'offline';

interface State {
  device: Device;
  conn: Conn;
  fatal: FatalReason | null;
  insecure: boolean;
  account: AccountView | null;
  room: RoomState | null;
  roomStatus: RoomStatus;
  clockSkew: number; // server time − my time (ms)
  versions: ServerVersions | null; // the server's version, the oldest extension it accepts, where to update
  note: string; // a short message under the chat, to me only: a command's answer, an error of an action in the chat
  toasts: ToastItem[]; // the Toasts at the bottom of the panel: errors of my actions outside the chat (fail())
  viewer: ViewerTarget | null; // the image viewer, open over the panel
  setDevice(p: Partial<Device>): void;
  set(p: Partial<Omit<State, 'set' | 'setDevice' | 'apply' | 'prependPage' | 'fail' | 'toast' | 'dropToast'>>): void;
  /** An error the server gave to an action made outside the chat (settings, account, the host's role, a move at a
   *  card table): a Toast (3 s; the same message again replaces it),
   *  seen wherever the panel is (openspec refactor-architecture, ui-library: « Erreurs visibles là où l'on agit »). */
  fail(error: string): void;
  /** A short message that is not an error (« Image copiée », « Réponse envoyée »): a Toast, 3 s. */
  toast(message: string, tone?: 'neutral' | 'ok'): void;
  dropToast(id: ToastItem['id']): void;
  apply(e: SequencedEvent): 'ok' | 'gap';
  prependPage(p: ChatPage): void;
}

const upsertMember = (list: MemberView[], m: MemberView) =>
  list.some(x => x.id === m.id) ? list.map(x => (x.id === m.id ? m : x)) : [...list, m];
const mapMessage = (list: MessageView[], id: number, f: (m: MessageView) => MessageView) =>
  list.map(m => (m.id === id ? f(m) : m));
let toastId = 0;

export const useStore = create<State>((set, get) => ({
  device: {
    code: '',
    server: '',
    theme: 'auto',
    glass: 'dark',
    layersFolded: false,
    notify: 'all',
    roomKey: '',
    recent: [],
    gifRecent: [],
    classicCards: false,
  },
  conn: 'idle',
  fatal: null,
  insecure: false,
  account: null,
  room: null,
  roomStatus: 'none',
  clockSkew: 0,
  versions: null,
  note: '',
  toasts: [],
  viewer: null,
  setDevice: p => {
    const device = { ...get().device, ...p };
    set({ device });
    void saveDevice(device);
  },
  set: p => set(p),
  fail: error => {
    // the same error again (a move clicked twice): one Toast, its 3 s started anew
    if (error)
      set({
        toasts: [...get().toasts.filter(t => t.message !== error), { id: ++toastId, message: error, tone: 'danger' }],
      });
  },
  toast: (message, tone = 'ok') =>
    set({ toasts: [...get().toasts.filter(t => t.message !== message), { id: ++toastId, message, tone }] }),
  dropToast: id => set({ toasts: get().toasts.filter(t => t.id !== id) }),
  apply: e => {
    const room = get().room;
    if (!room || e.seq <= room.seq) return 'ok';
    if (e.seq !== room.seq + 1) return 'gap';
    const next: RoomState = { ...room, seq: e.seq };
    if (e.type === 'message')
      next.chat = {
        ...room.chat,
        messages: room.chat.messages.some(m => m.id === e.message.id)
          ? room.chat.messages
          : [...room.chat.messages, e.message],
      };
    else if (e.type === 'message-removed')
      next.chat = { ...room.chat, messages: room.chat.messages.filter(m => m.id !== e.id) };
    else if (e.type === 'reactions')
      next.chat = {
        ...room.chat,
        messages: mapMessage(room.chat.messages, e.id, m => ({ ...m, reactions: e.reactions })),
      };
    else if (e.type === 'member') next.members = upsertMember(room.members, e.member);
    else if (e.type === 'host') next.hostId = e.hostId;
    else if (e.type === 'message-updated')
      next.chat = { ...room.chat, messages: mapMessage(room.chat.messages, e.message.id, () => e.message) };
    else if (e.type === 'message-edited') {
      // in its place (the same id: any count drawn from the list follows), and the new quote over its replies
      const { message, quote } = e;
      next.chat = {
        ...room.chat,
        messages: room.chat.messages.map(m =>
          m.id === message.id ? message : m.reply?.id === message.id ? { ...m, reply: quote } : m,
        ),
      };
    } else if (e.type === 'stickers') next.stickers = e.stickers;
    else if (e.type === 'emoji') next.emoji = e.emoji;
    else if (e.type === 'activity') {
      next.activity = e.activity;
      next.scope = e.scope;
    } else if (e.type === 'disk') next.disk = e.disk;
    else if (e.type === 'wheel') next.wheel = e.wheel;
    else if (e.type === 'cards') next.cards = e.cards;
    set({ room: next });
    return 'ok';
  },
  prependPage: p => {
    const room = get().room;
    if (!room) return;
    const known = new Set(room.chat.messages.map(m => m.id));
    set({
      room: {
        ...room,
        chat: {
          messages: [...p.messages.filter(m => !known.has(m.id)), ...room.chat.messages],
          hasMore: p.hasMore,
          start: p.start,
          since: null,
        },
      },
    });
  },
}));
