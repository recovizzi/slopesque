// The room's state under the events the server numbers (openspec chat-activity; store.ts keeps the order: a gap asks for
// the full state again): one pure function, exhaustive — an event type added to the protocol that is not handled here
// does not compile. An activity's view comes in an event named by the activity, carrying it under its key (its part
// of the room's state): replaced whole, whatever the activity.
import type { ActivityChoice, ChatPage, MemberView, MessageView, RoomEvent, RoomState } from '@slopesque/shared';

const upsertMember = (list: MemberView[], m: MemberView) =>
  list.some(x => x.id === m.id) ? list.map(x => (x.id === m.id ? m : x)) : [...list, m];
const mapMessage = (list: MessageView[], id: number, f: (m: MessageView) => MessageView) =>
  list.map(m => (m.id === id ? f(m) : m));

/** An activity's view: the event named by its activity, its view under the same key of the room's state. */
type ViewEvent = Extract<RoomEvent, { type: ActivityChoice['activity'] }>;
/** The room with an activity's new view. */
function withView(room: RoomState, e: ViewEvent): RoomState {
  const { type: _activity, ...view } = e,
    part: Partial<RoomState> = view; // its view is the room's state's own part (a key of RoomState)
  return { ...room, ...part };
}

/** The room after `e`, a new object (the sequence number is the store's). */
export function applyRoomEvent(room: RoomState, e: RoomEvent): RoomState {
  const messages = (list: MessageView[]): RoomState => ({ ...room, chat: { ...room.chat, messages: list } });
  switch (e.type) {
    case 'message-added':
      return messages(
        room.chat.messages.some(m => m.id === e.message.id) ? room.chat.messages : [...room.chat.messages, e.message],
      );
    case 'message-removed':
      return messages(room.chat.messages.filter(m => m.id !== e.id));
    case 'reactions':
      return messages(mapMessage(room.chat.messages, e.id, m => ({ ...m, reactions: e.reactions })));
    case 'member':
      return { ...room, members: upsertMember(room.members, e.member) };
    case 'host':
      return { ...room, host: e.host };
    case 'message-updated':
      return messages(mapMessage(room.chat.messages, e.message.id, () => e.message));
    case 'message-edited': {
      // in its place (the same id: any count drawn from the list follows), and the new quote over its replies
      const { message, quote } = e;
      return messages(
        room.chat.messages.map(m =>
          m.id === message.id ? message : m.reply?.id === message.id ? { ...m, reply: quote } : m,
        ),
      );
    }
    case 'stickers':
      return { ...room, stickers: e.stickers };
    case 'emoji':
      return { ...room, emoji: e.emoji };
    case 'activity':
      return { ...room, activity: e.activity, scope: e.scope };
    default:
      return withView(room, e); // an event of the protocol that is neither the above nor a view does not compile
  }
}

/** The room with an older page of its chat put before the messages it has (the ones it already has left out). */
export function prependChatPage(room: RoomState, p: ChatPage): RoomState {
  const known = new Set(room.chat.messages.map(m => m.id));
  return {
    ...room,
    chat: {
      messages: [...p.messages.filter(m => !known.has(m.id)), ...room.chat.messages],
      more: p.more,
      start: p.start,
      after: null,
    },
  };
}
