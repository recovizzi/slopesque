// What a kind of message shows of its own data, reader by reader: said by the module that owns the kind (the chat's
// polls: activities/poll, MessageStore.showKind), read by messageView. A kind none said shows none of its own data.
import type { MessageKind } from '@slopesque/shared';
import type { MessageData } from '../db/schema.js';

/** The fields of a message's data that a reader (`me`; null: a view sent to everyone) gets, for one kind. */
export type KindView = (kept: MessageData, me: string | null) => Record<string, unknown>;

/** Who reads a message (null: a view sent to everyone), and the views of the kinds whose data depends on him. */
export interface Reader {
  me: string | null;
  kinds: ReadonlyMap<MessageKind, KindView>;
}
