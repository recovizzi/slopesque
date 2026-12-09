// A chat poll's data: as read from its message (one kept before the minimum and the author existed gets their defaults)
// and as a player sees it, without the answers that are not his to see yet (openspec: add-poll-app).
import type { ChatPollView, MessageView } from '@slopesque/shared';
import type { KeptChatPoll, StoredChatPoll } from '../../db/schema.js';
import type { KindView } from '../../messages/kind-views.js';

/** A chat poll as read from its message: one kept before add-poll-app (a poll continued from the activity, no
 *  minimum) has a minimum of 1. */
export function storedPoll(p: KeptChatPoll): StoredChatPoll {
  return {
    poll: p.poll,
    author: p.author ?? null,
    secret: p.secret ?? false,
    seconds: p.seconds ?? 300,
    deadline: p.deadline,
    min: p.min ?? 1,
    answers: p.answers ?? {},
    closed: p.closed ?? true,
    outcome: p.outcome ?? null,
  };
}
/** What a player (`me`; null: nobody's own view) sees of it: how many answered, his own answer, whether its minimum is
 *  reached; while open, who answered (not what, and not even who when secret: the order of the answers would tell);
 *  closed, the answers — when secret under aliases ordered by the answers themselves, the outcome without names. */
export function chatPollView(p: StoredChatPoll, me: string | null): ChatPollView {
  const ids = Object.keys(p.answers),
    count = ids.length;
  const { answers: _all, ...kept } = p;
  const base = { ...kept, count, validated: count >= p.min, mine: me === null ? null : (p.answers[me] ?? null) };
  if (!p.closed) return { ...base, answered: p.secret ? [] : ids, answers: null, outcome: null };
  if (!p.secret) return { ...base, answered: ids, answers: p.answers };
  const sorted = Object.values(p.answers).sort((a, b) => (JSON.stringify(a) < JSON.stringify(b) ? -1 : 1));
  return {
    ...base,
    answered: [],
    answers: Object.fromEntries(sorted.map((a, i) => [`r${i}`, a])),
    outcome: p.outcome ? { ...p.outcome, ranked: p.outcome.ranked.map(r => ({ ...r, ids: [] })) } : null,
  };
}
/** A poll's message as one player sees it: the view built once for everyone (reactions, quote), his poll's view in it. */
export function pollMessageFor(view: MessageView, cp: StoredChatPoll, me: string): MessageView {
  return { ...view, kind: 'poll', data: { chatPoll: chatPollView(cp, me) } };
}
/** What a poll's message shows its reader of its data (MessageStore.showKind): his poll's view, none without a poll. */
export const pollData: KindView = (kept, me) =>
  kept.chatPoll ? { chatPoll: chatPollView(storedPoll(kept.chatPoll), me) } : {};
