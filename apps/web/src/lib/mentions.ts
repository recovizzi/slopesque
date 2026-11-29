// Mentions without DOM (openspec: add-mentions): whether a message mentions me — for the chat's highlight and, later,
// the blue badges of the drawer and of the extension's icon (EXT-001: a service worker, so plain values in and out).
// The mentions themselves are read by @slopesque/shared's mentionsOf, which trusts nothing in a message's `data`.
import { mentionsOf } from '@slopesque/shared';

/** What is read of a message (a `MessageView` fits). */
export interface MentioningMessage {
  from: string | null;
  data?: Record<string, unknown> | null;
}

/** The message mentions me (`me`: my account's id, the id the room shows for me) and is not mine. */
export const mentionsMe = (m: MentioningMessage, me: string) =>
  !!me && m.from !== me && mentionsOf(m.data).some(x => x.id === me);
