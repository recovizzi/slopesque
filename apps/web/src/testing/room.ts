// Typed, complete values for the tests: a room as the server sends it, the player's account, a member, a message.
// Each takes the fields a test cares about; the others are the quiet default (an empty chat in the chat activity,
// nobody at the table, a player's text, a vote running), so a component reads a whole value and not a hole.
import type { Vote } from '@slopesque/engines';
import type {
  AccountView,
  ActivityChoice,
  MemberView,
  MessageBase,
  MessageDataOf,
  MessageKind,
  MessageView,
  RoomState,
} from '@slopesque/shared';

export function account(over: Partial<AccountView> = {}): AccountView {
  return { id: 'lea', name: 'Léa', gifFavorites: [], hue: null, quickReaction: null, rooms: [], ...over };
}

export function member(over: Partial<MemberView> = {}): MemberView {
  const id = over.id ?? 'lea';
  return {
    id,
    name: over.name ?? id,
    hue: 200,
    photo: null,
    presence: 'here',
    awaySince: null,
    playing: false,
    scores: {},
    credit: 0,
    joinedAt: 0,
    ...over,
  };
}

/** What a test gives of a message: any of its fields, its data of its kind's. */
export type MessageOver = Partial<MessageBase> &
  { [K in MessageKind]: { kind?: K; data?: MessageDataOf[K] } }[MessageKind];

/** A message of the chat: a player's text, unless `over` gives a kind (with its data, null when left out). */
export function message(over: MessageOver = {}): MessageView {
  return {
    id: 1,
    from: 'lea',
    kind: 'text',
    data: null,
    text: '',
    at: 0,
    reply: null,
    reactions: {},
    media: null,
    preview: null,
    scope: null,
    editedAt: null,
    ...over,
  } as MessageView;
}

/** A vote of the chat, running: Hugo proposes, nobody has voted yet. */
export function vote(over: Partial<Vote> = {}): Vote {
  return { kind: 'activity', by: 'hugo', label: 'x', voters: [], yesVoters: [], noVoters: [], deadline: 0, ...over };
}

/** The Demi-disque's slice of a room: in the lobby, its rules the ray's. */
export function diskView(over: Partial<RoomState['disk']> = {}): RoomState['disk'] {
  return {
    rules: { topic: 'Chaud', left: 'Froid', right: 'Chaud', roundSeconds: 30, mode: 'ray' },
    pending: null,
    round: 0,
    phase: 'lobby',
    word: '',
    mode: 'ray',
    target: null,
    host: null,
    guesses: {},
    results: {},
    hostPoints: null,
    deadline: null,
    ...over,
  };
}

/** The card table's slice of a room: nobody seated, no game running. */
export function cardsView(over: Partial<RoomState['cards']> = {}): RoomState['cards'] {
  return {
    game: 'tdc',
    playerCount: 4,
    settings: {
      tdc: 4,
      tarot: 4,
      holdem: 6,
      coinche: 4,
      bots: 'moyen',
      coincheTarget: 1000,
      dealMode: 'random',
      holdemRules: { stack: 1000, every: 10 },
      look: { trumps: null, back: null, bots: null },
    },
    seats: [],
    waiting: [],
    paid: {},
    playing: false,
    turnSince: 0,
    late: null,
    look: { trumps: null, back: null, bots: null },
    tricksVisible: false,
    next: null,
    tdc: null,
    tarot: null,
    holdem: null,
    coinche: null,
    ...over,
  };
}

/** An activity of the room (the Demi-disque in the mode it has): to stand for the one being played. */
export function choice(activity: 'chat' | 'wheel' | 'disk'): ActivityChoice {
  return activity === 'disk' ? { activity, mode: null } : { activity };
}

/** A room in the chat activity, its chat and members empty, the player `me` its host. */
export function roomState(over: Partial<RoomState> = {}): RoomState {
  return {
    sequence: 1,
    room: { key: 'ABCD-EFGH', name: 'Salon', createdAt: 0 },
    me: 'lea',
    host: 'lea',
    members: [],
    chat: { messages: [], more: false, start: 'begin', after: null },
    stickers: [],
    emoji: [],
    activity: { activity: 'chat' },
    scope: '',
    notice: null,
    disk: diskView(),
    wheel: { phase: 'writing', items: [], spin: null, needle: 0, round: 0 },
    cards: cardsView(),
    serverTime: 0,
    ...over,
  };
}
