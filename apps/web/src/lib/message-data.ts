// What a message carries in its `data`, typed by its kind (MessageView in packages/shared: `m.kind === 'vote'` makes
// `m.data` a vote's), read here where the type can't vouch for it: a Texte riche document of a format this panel
// reads, a proposition's publication with what opens it — each null when the message is not of that kind or lacks what
// it needs (a message from a newer server, or kept on the device by an older panel) —, and the vote running in the
// chat.
import type { Vote } from '@slopesque/engines';
import {
  mentionsOf,
  type DocMessageData,
  type MessageKindData,
  type MessageView,
  type ProposalMessageData,
} from '@slopesque/shared';

/** A proposition's publication line read safely (null: not one, or without what opens it). Its mentions are those
 *  of its text, like a message's (mentionMarks). */
export function proposalDataOf(m: MessageKindData): ProposalMessageData | null {
  if (m.kind !== 'proposal') return null;
  const p = m.data?.proposal;
  if (!p || !Number.isInteger(p.id) || typeof p.title !== 'string') return null;
  return { proposal: { id: p.id, title: p.title }, mentions: mentionsOf(m.data) };
}

/** The vote running in the chat, the latest first: its card has no result yet. */
export const openVote = (messages: readonly MessageView[]): { id: number; vote: Vote } | null => {
  for (const m of messages.toReversed())
    if (m.kind === 'vote' && !m.data.vote.result) return { id: m.id, vote: m.data.vote };
  return null;
};

/** A message's document, read safely (null: not a document, or not one this panel can read). */
export function docDataOf(m: MessageKindData): DocMessageData | null {
  if (m.kind !== 'doc') return null;
  const d = m.data;
  if (!d?.doc || d.doc.v !== 1 || !Array.isArray(d.doc.content)) return null;
  return {
    doc: d.doc,
    pictures: d.pictures ?? {},
    mentions: Array.isArray(d.mentions) ? d.mentions : [],
    participants: Array.isArray(d.participants) ? d.participants : [],
  };
}
