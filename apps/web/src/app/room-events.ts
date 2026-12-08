// The room's state under the events the server numbers (openspec chat-activity; store.ts keeps the order: a gap asks for
// the full state again): one pure function, exhaustive — an event type added to the protocol that is not handled here
// does not compile.
import type { CardsView, ChatPage, MemberView, MessageView, RoomEvent, RoomState } from '@slopesque/shared';

const upsertMember = (list: MemberView[], m: MemberView) =>
  list.some(x => x.id === m.id) ? list.map(x => (x.id === m.id ? m : x)) : [...list, m];
const mapMessage = (list: MessageView[], id: number, f: (m: MessageView) => MessageView) =>
  list.map(m => (m.id === id ? f(m) : m));
/** The table's new view, its look the same object while it is equal (the cards drawn with it: features/cards/look.ts). */
const keepLook = (was: CardsView, next: CardsView): CardsView =>
  next.look !== was.look && JSON.stringify(was.look) === JSON.stringify(next.look) ? { ...next, look: was.look } : next;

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
      return { ...room, hostId: e.hostId };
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
    case 'disk':
      return { ...room, disk: e.disk };
    case 'wheel':
      return { ...room, wheel: e.wheel };
    case 'cards':
      return { ...room, cards: keepLook(room.cards, e.cards) };
    default: {
      const unhandled: never = e;
      return unhandled;
    }
  }
}

/** The room with an older page of its chat put before the messages it has (the ones it already has left out). */
export function prependChatPage(room: RoomState, p: ChatPage): RoomState {
  const known = new Set(room.chat.messages.map(m => m.id));
  return {
    ...room,
    chat: {
      messages: [...p.messages.filter(m => !known.has(m.id)), ...room.chat.messages],
      hasMore: p.hasMore,
      start: p.start,
      since: null,
    },
  };
}
