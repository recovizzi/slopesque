// The pure parts of a chat message: what a reply quotes, what a chat poll shows, the credit line's data.
import { mentionsOf, RETENTION, type ChatPollView, type PollAnswer, type Quote } from '@slopesque/shared';
import type { messages } from '../db/schema.js';

export type Row = typeof messages.$inferSelect;
/** What a credit line keeps (the interface reads it from the message's data). */
export type CreditData = { by: string; to: string; delta: number; tier: string; words: string };

/** How much of the quoted message's text a quote keeps. */
const QUOTE_LENGTH = 200;

/** What a reply shows of the message it answers; `gone` once it is deleted (more than 30 days old). Its mentions
 *  (openspec: add-mentions) come along, so the quote shows each player's current name even when the quoted message
 *  is not loaded: those that end within the text kept, a mention cut by it dropped (its « @… » then stays text). */
export function quote(id: number, m: Row | undefined): Quote {
  if (!m) return { id, from: null, text: '', kind: 'text', gone: true, mentions: [] };
  // a chat image older than a week is gone: the quote says it (« Image expirée »)
  const expired = m.mediaKind === 'image' && Date.now() - m.createdAt.getTime() > RETENTION.chatImages;
  const text = m.text.slice(0, QUOTE_LENGTH);
  const mentions = mentionsOf(m.data)
    .filter(x => x.at + x.len <= text.length)
    .map(({ id: who, at, len }) => ({ id: who, at, len }));
  return {
    id,
    from: m.authorId,
    text,
    kind: m.mediaKind ?? m.kind,
    gone: false,
    mentions,
    ...(expired ? { expired: true } : {}),
  };
}

/** A poll continued in the chat, as kept in its message (all the answers). */
export interface StoredChatPoll extends Omit<ChatPollView, 'answered' | 'answers'> {
  answers: Record<string, PollAnswer>;
}
/** What everyone sees of it: while open, who answered (not what); closed, the answers (anonymous when secret). */
export function chatPollView(p: StoredChatPoll): ChatPollView {
  const answered = Object.keys(p.answers);
  if (!p.closed) return { ...p, answered, answers: null, outcome: null };
  if (!p.secret) return { ...p, answered, answers: p.answers };
  const alias = new Map(answered.map((id, i) => [id, `r${i}`]));
  return {
    ...p,
    answered: [],
    answers: Object.fromEntries(Object.entries(p.answers).map(([id, a]) => [alias.get(id)!, a])),
    outcome: p.outcome ? { ...p.outcome, ranked: p.outcome.ranked.map(r => ({ ...r, ids: [] })) } : null,
  };
}
