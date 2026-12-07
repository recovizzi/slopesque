// What a message keeps in its `data` column (jsonb): the fields of each kind of message and of a player's text. The
// view a player sees is built from these by `messageView` (messages/message-views.ts), field by field.
import type { Vote } from '@slopesque/engines';
import type {
  ChatPollView,
  CreditMessageData,
  LinkPreview,
  Mention,
  PollAnswer,
  ProposalMessageData,
  RichDoc,
  TextRange,
} from '@slopesque/shared';

/** A poll of the chat as kept in its message: all the answers (openspec: add-poll-app). */
export interface StoredChatPoll {
  poll: ChatPollView['poll'];
  author: string | null;
  secret: boolean;
  seconds: number;
  deadline: number;
  min: number;
  answers: Record<string, PollAnswer>;
  closed: boolean;
  outcome: ChatPollView['outcome'];
}
/** A poll as it may have been kept: one continued from the activity (its `host`, no minimum) lacks fields. */
export type KeptChatPoll = Partial<StoredChatPoll> &
  Pick<StoredChatPoll, 'poll' | 'deadline'> & { host?: string | null };

/** A message's `data`. A player's text has `preview`, `mentions` and `participants`; a system line `literal`; each
 *  other kind its own fields: a vote's `vote`, a credit line's `by`…`words` (CreditMessageData), a poll's `chatPoll`,
 *  a document's `doc` (and its mentions), a proposal line's `proposal` (and its mentions). */
export type MessageData = Partial<CreditMessageData> & {
  preview?: LinkPreview;
  mentions?: Mention[];
  participants?: string[];
  literal?: TextRange[];
  vote?: Vote;
  chatPoll?: KeptChatPoll;
  doc?: RichDoc;
  proposal?: ProposalMessageData['proposal'];
};
