// Mentions without DOM (openspec: add-mentions): whether a message mentions me — for the chat's highlight and the blue
// badges of the drawer and of the extension's icon. The rule (a mention of me, « @everyone », an « @activity » whose
// frozen participants hold me; never my own message) is @slopesque/shared's mentionsMember, the one place that
// knows it: this is its name on the interface's side.
import { mentionsMember, type MentioningMessage } from '@slopesque/shared';

export type { MentioningMessage };

/** The message mentions me (`me`: my account's id, the id the room shows for me) and is not mine. */
export const mentionsMe = (m: MentioningMessage, me: string) => mentionsMember(m, me);
