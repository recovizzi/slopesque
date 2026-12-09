// The chat's rules of display, without React or DOM (model.test.ts): which lines are shown, when the list counts as
// « at its bottom » (followed) or « at its top » (older messages asked for), what the button back to the bottom, a
// reaction and a quote say; which of my messages I may still edit (openspec: add-message-edit).
import { DOC_EDIT_WINDOW, editCheck, MINUTE, type MemberView, type MessageView } from '@slopesque/shared';
import { quoteWord } from './messages/lines';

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

/** The button back to the bottom: its title, and its count (99 at most). */
export const unreadTitle = (n: number) =>
  n ? `${n} nouveau${n > 1 ? 'x' : ''} message${n > 1 ? 's' : ''} : revenir en bas` : 'Revenir en bas du chat';
export const unreadCount = (n: number) => (n > 99 ? '99+' : String(n));

/** Who reacted (the hover tip), « Toi » for me. */
export const reactionNames = (ids: string[], members: ReadonlyMap<string, MemberView>, me: string) =>
  ids.map(id => (id === me ? 'Toi' : (members.get(id)?.name ?? '?'))).join(', ');
export const reactionLabel = (e: string, n: number) => `${e} : ${n} réaction${n > 1 ? 's' : ''}`;

/** A piece of a quote: plain text, a remark in italics, or the player's text (custom emoji shown, no link). */
export type QuotePart = { kind: 'plain' | 'em' | 'text'; text: string };
const plain = (text: string): QuotePart => ({ kind: 'plain', text }),
  said = (text: string): QuotePart => ({ kind: 'text', text });
const PICTURES = ['image', 'media', 'sticker', 'gif'];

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
  const word = quoteWord(q.kind); // a kind's own word (lines.ts), then its text: « Texte riche · titre »
  if (word) return [plain(word), ...tail];
  return [said(q.text)];
}
/** The quoted message whole (the bubble over a reply's quote): a picture's message, or a kind's with its own word, as
 *  in a quote; a text as is. */
export const fullQuoteParts = (q: Quoted) =>
  PICTURES.includes(q.kind) || quoteWord(q.kind) ? quoteParts(q) : [said(q.text)];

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
