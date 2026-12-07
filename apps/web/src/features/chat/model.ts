// The chat's rules of display, without React or DOM (model.test.ts): which lines are shown and what each is, when the
// list counts as « at its bottom » (followed) or « at its top » (older messages asked for), what the button back to
// the bottom, a reaction and a quote say; which of my messages I may still edit (openspec: add-message-edit).
import type { Vote } from '@slopesque/engines';
import {
  DOC_EDIT_WINDOW,
  editCheck,
  mentionsOf,
  MINUTE,
  type ChatPollView,
  type CreditMessageData,
  type MemberView,
  type MessageView,
  type PollMessageData,
  type ProposalMessageData,
  type VoteMessageData,
} from '@slopesque/shared';

/** Under this distance (px) from an end of the list: at its bottom, or at its top. */
const EDGE = 40;
interface Scroll {
  scrollHeight: number;
  scrollTop: number;
  clientHeight: number;
}
export const nearBottom = (el: Scroll) => el.scrollHeight - el.scrollTop - el.clientHeight < EDGE;
export const nearTop = (el: Pick<Scroll, 'scrollTop'>) => el.scrollTop < EDGE;

/** A game's system line is shown only during that activity's session (RoomState.scope). */
export const inScope = (m: MessageView, scope: string | null | undefined) => !m.scope || m.scope === scope;
/** The lines arrived after the message `seen` and shown: what the button back to the bottom counts. */
export const freshCount = (list: MessageView[], seen: number, scope: string | null | undefined) =>
  list.filter(m => m.id > seen && inScope(m, scope)).length;

type LineKind = 'vote' | 'poll' | 'credit' | 'proposal' | 'system' | 'message';

/** A proposition's publication line read safely (null: not one, or without what opens it). Its mentions are those
 *  of its text, like a message's (mentionMarks). */
export function proposalDataOf(m: Pick<MessageView, 'kind' | 'data'>): ProposalMessageData | null {
  if (m.kind !== 'proposal' || !m.data) return null;
  const p = (m.data as { proposal?: Partial<ProposalMessageData['proposal']> }).proposal;
  if (!p || !Number.isInteger(p.id) || typeof p.title !== 'string') return null;
  return { proposal: { id: p.id!, title: p.title }, mentions: mentionsOf(m.data) };
}

/** A vote's card read from its message (null: not a vote, or without it). */
export const voteOf = (m: Pick<MessageView, 'kind' | 'data'>): Vote | null =>
  m.kind === 'vote' ? ((m.data as Partial<VoteMessageData> | null)?.vote ?? null) : null;
/** A poll's view read from its message (null: not a poll, or without it). */
export const pollOf = (m: Pick<MessageView, 'kind' | 'data'>): ChatPollView | null =>
  m.kind === 'poll' ? ((m.data as Partial<PollMessageData> | null)?.chatPoll ?? null) : null;
/** A social credit change read from its message (null: not one). */
export const creditOf = (m: Pick<MessageView, 'kind' | 'data'>): CreditMessageData | null =>
  m.kind === 'credit' ? (m.data as CreditMessageData | null) : null;
/** The vote running in the chat, the latest first: its card has no result yet. */
export const openVote = (messages: readonly MessageView[]): { id: number; vote: Vote } | null => {
  for (const m of messages.toReversed()) {
    const vote = voteOf(m);
    if (vote && !vote.result) return { id: m.id, vote };
  }
  return null;
};

/** What a line of the chat is: a vote, a poll of the chat, a change of social credit, a proposition's publication
 *  (openspec: add-proposals-app), a line of the room, or a player's message. */
export function lineKind(m: MessageView): LineKind {
  if (voteOf(m)) return 'vote';
  if (pollOf(m)) return 'poll';
  if (creditOf(m)) return 'credit';
  if (proposalDataOf(m)) return 'proposal';
  if (m.from === null || m.kind === 'system' || m.kind === 'proposal') return 'system'; // a proposal line without its data: as a line of the room
  return 'message';
}

/** The button back to the bottom: its title, and its count (99 at most). */
export const unreadTitle = (n: number) =>
  n ? `${n} nouveau${n > 1 ? 'x' : ''} message${n > 1 ? 's' : ''} : revenir en bas` : 'Revenir en bas du chat';
export const unreadCount = (n: number) => (n > 99 ? '99+' : String(n));

/** Who reacted (the hover tip), « Toi » for me. */
export const reactionNames = (ids: string[], members: Map<string, MemberView>, me: string) =>
  ids.map(id => (id === me ? 'Toi' : (members.get(id)?.name ?? '?'))).join(', ');
export const reactionLabel = (e: string, n: number) => `${e} : ${n} réaction${n > 1 ? 's' : ''}`;

/** A piece of a quote: plain text, a remark in italics, or the player's text (custom emoji shown, no link). */
export type QuotePart = { kind: 'plain' | 'em' | 'text'; text: string };
const plain = (text: string): QuotePart => ({ kind: 'plain', text }),
  said = (text: string): QuotePart => ({ kind: 'text', text });
const PICTURES = ['image', 'media', 'sticker', 'gif', 'doc'];

/** What a quote reads of a message: its text, what its picture is (or was), whether it was taken off. */
type Quoted = { text: string; kind: string; expired?: boolean; removed?: boolean };
/** A message of the list as a quote reads it (the bars above the field): its picture's kind, not « media ». */
export const quoted = (m: MessageView): Quoted => ({
  text: m.text,
  kind: m.media?.kind ?? m.kind,
  ...(m.media?.removed ? { removed: true } : {}),
});

/** What a picture its author took off leaves (openspec: add-message-edit): « Image retirée », « Sticker retiré »… */
export const removedLabel = (kind: string) =>
  kind === 'sticker' ? 'Sticker retiré' : kind === 'gif' ? 'GIF retiré' : 'Image retirée';

/** A message in short, for a quote (one line, cut by CSS): its text, or what its picture was. */
export function quoteParts(q: Quoted): QuotePart[] {
  const tail = q.text ? [plain(' · '), said(q.text)] : [];
  if (q.removed) return [{ kind: 'em', text: removedLabel(q.kind) }];
  if (q.expired) return [plain('📷 '), { kind: 'em', text: 'Image expirée' }, ...tail]; // a week old: deleted
  if (q.kind === 'image' || q.kind === 'media') return q.text ? [plain('📷 '), said(q.text)] : [plain('📷 Image')];
  if (q.kind === 'sticker' || q.kind === 'gif') return [plain(q.kind === 'gif' ? 'GIF' : 'Sticker'), ...tail];
  if (q.kind === 'doc') return [plain('Texte riche'), ...tail]; // its title (openspec: add-richtext-app)
  return [said(q.text)];
}
/** The quoted message whole (the bubble over a reply's quote): a picture's message as in a quote, a text as is. */
export const fullQuoteParts = (q: Quoted) => (PICTURES.includes(q.kind) ? quoteParts(q) : [said(q.text)]);

/** A file's size, in French units. */
export const fmtSize = (n: number) =>
  n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} Ko` : `${(n / 1024 / 1024).toFixed(1).replace('.', ',')} Mo`;

/** A CSS `url()` of an address (a preview's picture): quoted, its quotes and backslashes escaped. */
export const cssUrl = (s: string) =>
  `url("${s.replace(/["\\\n\r]/g, c => `\\${c === '\n' ? 'a ' : c === '\r' ? 'd ' : c}`)}")`;

/** My messages I may still edit at `now` (the server's time): `editCheck`, the server's rule, from the newest back to
 *  the first one sent well before the window (the older ones can't be; a minute more for two messages written at once,
 *  whose times may come a little out of order). Their ids, oldest first. */
export function editableIds(list: readonly MessageView[], me: string, now: number): number[] {
  const out: number[] = [];
  for (let i = list.length - 1; i >= 0; i--) {
    const m = list[i]!;
    if (now - m.at >= DOC_EDIT_WINDOW + MINUTE) break;
    if (editCheck(m, me, now) === 'ok') out.unshift(m.id);
  }
  return out;
}
