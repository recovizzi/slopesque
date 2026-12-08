// What a message carries in its `data`, read safely (the server's shapes: MessageDataOf in packages/shared): a vote's
// card, a poll's view, a change of social credit, a Texte riche document, a proposition's publication — each null when
// the message is not of that kind or lacks what it needs (a message from a newer server) —, and the vote running in
// the chat. The one place the untyped `data` is read as a kind's data.
import type { Vote } from '@slopesque/engines';
import {
  mentionsOf,
  type ChatPollView,
  type CreditMessageData,
  type DocMessageData,
  type MessageView,
  type PollMessageData,
  type ProposalMessageData,
  type VoteMessageData,
} from '@slopesque/shared';

type Carrier = Pick<MessageView, 'kind' | 'data'>;

/** A proposition's publication line read safely (null: not one, or without what opens it). Its mentions are those
 *  of its text, like a message's (mentionMarks). */
export function proposalDataOf(m: Carrier): ProposalMessageData | null {
  if (m.kind !== 'proposal' || !m.data) return null;
  const p = (m.data as { proposal?: Partial<ProposalMessageData['proposal']> }).proposal;
  if (!p || !Number.isInteger(p.id) || typeof p.title !== 'string') return null;
  return { proposal: { id: p.id!, title: p.title }, mentions: mentionsOf(m.data) };
}

/** A vote's card read from its message (null: not a vote, or without it). */
export const voteOf = (m: Carrier): Vote | null =>
  m.kind === 'vote' ? ((m.data as Partial<VoteMessageData> | null)?.vote ?? null) : null;
/** A poll's view read from its message (null: not a poll, or without it). */
export const pollOf = (m: Carrier): ChatPollView | null =>
  m.kind === 'poll' ? ((m.data as Partial<PollMessageData> | null)?.chatPoll ?? null) : null;
/** A social credit change read from its message (null: not one). */
export const creditOf = (m: Carrier): CreditMessageData | null =>
  m.kind === 'credit' ? (m.data as CreditMessageData | null) : null;
/** The vote running in the chat, the latest first: its card has no result yet. */
export const openVote = (messages: readonly MessageView[]): { id: number; vote: Vote } | null => {
  for (const m of messages.toReversed()) {
    const vote = voteOf(m);
    if (vote && !vote.result) return { id: m.id, vote };
  }
  return null;
};

/** A message's document, read safely (null: not a document, or not one this panel can read). */
export function docDataOf(m: Carrier): DocMessageData | null {
  if (m.kind !== 'doc' || !m.data) return null;
  const d = m.data as Partial<DocMessageData>;
  if (!d.doc || d.doc.v !== 1 || !Array.isArray(d.doc.content)) return null;
  return {
    doc: d.doc,
    pictures: d.pictures ?? {},
    mentions: Array.isArray(d.mentions) ? d.mentions : [],
    participants: Array.isArray(d.participants) ? d.participants : [],
  };
}
