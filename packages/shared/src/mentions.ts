// Mentions in a player's message (openspec: add-mentions). The text keeps a readable « @Léa » as it was written; the
// message's `data.mentions` says who each one targets: the member's id (MemberView.id, the account's id the room
// already receives in every message's `from`, usable for nothing but naming a member), where it starts in the text
// and its length. Two special words target a group (design decision 7): « @everyone », every member of the room, and
// « @activity », the participants of the activity, frozen by the server when the message is sent in the message's
// `data.participants` (one list per message, whatever the number of « @activity »). The client finds them as it sends
// (findMentions); the server keeps only those it checks (checkMentions: a member of the room, « @ » and his current
// name at that place; a special word at its place, an « @activity » with participants); everyone reads them back
// with mentionsOf and participantsOf, which trust nothing in `data`; and mentionsMe says whether a message mentions
// me (the chat's mark, the blue unread badges), a reply to my message included: the one place that knows a special
// mention or a reply includes me. No import:
// the extension's service worker bundles it with unread.ts.

/** At most this many mentions in one message (more are refused by the intent's schema). */
export const MAX_MENTIONS = 10;
/** At most this many participants frozen for « @activity » (the first ones, in the order they came to the room). */
export const MAX_PARTICIPANTS = 50;

/** The special words, as typed after « @ »: every member of the room, the participants of the activity. */
export const SPECIAL_MENTIONS = ['everyone', 'activity'] as const;
export type SpecialMention = (typeof SPECIAL_MENTIONS)[number];

/** A mention of a member: `text.slice(at, at + len)` is « @ » and the name written when it was sent. */
export interface MemberMention {
  id: string;
  at: number;
  len: number;
}
/** A mention of a group: `text.slice(at, at + len)` is « @everyone » or « @activity ». */
export interface SpecialMentionEntry {
  special: SpecialMention;
  at: number;
  len: number;
}
export type Mention = MemberMention | SpecialMentionEntry;

/** What the client claims: who (a member, or a special word), and where the « @ » is (the server measures the rest). */
export type MentionClaim = { id: string; at: number } | { special: SpecialMention; at: number };

/** What a message keeps (its `data`): its mentions, and the participants frozen for « @activity » when one is kept. */
export interface MentionData {
  mentions: Mention[];
  participants?: string[];
}

const WORD = /[\p{L}\p{N}_]/u;
/** « @name » at `at` stands alone: no letter right before the « @ » (an address), none right after the name. */
const standsAt = (text: string, at: number, name: string) =>
  name !== '' &&
  text.startsWith(`@${name}`, at) &&
  (at === 0 || !WORD.test(text[at - 1]!)) &&
  !WORD.test(text[at + 1 + name.length] ?? '');

/** The mentions written in `text`: « @everyone » and « @activity » first (they win over a member of that name), then
 *  each « @name » of a candidate (the longest name first: « @Léandre » is not « @Léa »; two candidates of the same
 *  name: the first one, the one picked from the suggestions), MAX_MENTIONS at most. */
export function findMentions(text: string, candidates: readonly { id: string; name: string }[]): MentionClaim[] {
  const byName = new Map<string, string>();
  for (const c of candidates) if (c.name && !byName.has(c.name)) byName.set(c.name, c.id);
  const names = [...byName.keys()].sort((a, b) => b.length - a.length);
  const out: MentionClaim[] = [];
  for (let at = text.indexOf('@'); at >= 0 && out.length < MAX_MENTIONS; at = text.indexOf('@', at + 1)) {
    const special = SPECIAL_MENTIONS.find(w => standsAt(text, at, w));
    if (special) {
      out.push({ special, at });
      at += special.length;
      continue;
    }
    const name = names.find(n => standsAt(text, at, n));
    if (name === undefined) continue;
    out.push({ id: byName.get(name)!, at });
    at += name.length;
  }
  return out;
}

/** The mentions the server keeps: each claimed id must be a member of the room (`names`: id → current name), else
 *  the message is refused (`stranger`); a claim whose place doesn't read « @ » and that member's current name (he
 *  renamed meanwhile, or the offset is wrong) — or the special word — is dropped, as is one that overlaps another, and
 *  an « @activity » when there is no participant. `participants`: who takes part in the activity now, the author left
 *  out (none given: no « @activity » is kept); returned, MAX_PARTICIPANTS at most, when an « @activity » is kept.
 *  Sorted by place. */
export function checkMentions(
  text: string,
  claims: readonly MentionClaim[],
  names: ReadonlyMap<string, string>,
  participants: readonly string[] = [],
): MentionData | { stranger: string } {
  const kept: Mention[] = [];
  for (const c of claims) {
    if ('special' in c) {
      if (c.special === 'activity' && !participants.length) continue;
      if (standsAt(text, c.at, c.special)) kept.push({ special: c.special, at: c.at, len: c.special.length + 1 });
      continue;
    }
    const name = names.get(c.id);
    if (name === undefined) return { stranger: c.id };
    if (standsAt(text, c.at, name)) kept.push({ id: c.id, at: c.at, len: name.length + 1 });
  }
  kept.sort((a, b) => a.at - b.at);
  const mentions: Mention[] = [];
  for (const m of kept) {
    const last = mentions.at(-1);
    if (!last || m.at >= last.at + last.len) mentions.push(m);
  }
  return mentions.some(m => 'special' in m && m.special === 'activity')
    ? { mentions, participants: [...new Set(participants)].slice(0, MAX_PARTICIPANTS) }
    : { mentions };
}

const isPlace = (m: { at?: unknown; len?: unknown }) =>
  Number.isInteger(m.at) && Number.isInteger(m.len) && (m.at as number) >= 0 && (m.len as number) > 1;
/** One entry of `data.mentions`, if well-formed: a member's, or a special word's (its fields only). */
function mentionOf(x: unknown): Mention | null {
  if (typeof x !== 'object' || x === null) return null;
  const m = x as { id?: unknown; special?: unknown; at?: unknown; len?: unknown };
  if (!isPlace(m)) return null;
  const at = m.at as number,
    len = m.len as number;
  if (typeof m.id === 'string') return { id: m.id, at, len };
  if (SPECIAL_MENTIONS.includes(m.special as SpecialMention)) return { special: m.special as SpecialMention, at, len };
  return null;
}

/** A message's (or a quote's) mentions, read from its `data` (anything the server or the device kept): only
 *  well-formed ones, with their own fields only. */
export function mentionsOf(data: unknown): Mention[] {
  const list = (data as { mentions?: unknown } | null | undefined)?.mentions;
  if (!Array.isArray(list)) return [];
  return list.map(mentionOf).filter((m): m is Mention => m !== null);
}

/** The participants frozen for a message's « @activity » (its `data.participants`): ids only. */
export function participantsOf(data: unknown): string[] {
  const list = (data as { participants?: unknown } | null | undefined)?.participants;
  return Array.isArray(list) ? list.filter((x): x is string => typeof x === 'string') : [];
}

/** Whether one mention of a message targets `memberId` (`participants`: the message's, participantsOf). */
export const mentionTargets = (m: Mention, memberId: string, participants: readonly string[]) =>
  'id' in m ? m.id === memberId : m.special === 'everyone' || participants.includes(memberId);

/** What is read of a message to know whether it mentions me: its author (null: the room), its data, and the author
 *  of the message it answers (a `MessageView` fits, its `reply` a Quote; a row of the server's as
 *  `{ from: authorId, data, reply: { from: quoted's authorId } }`). */
export interface MentioningMessage {
  from: string | null;
  data?: unknown;
  reply?: { from: string | null } | null;
}

/** The message mentions me (`me`: my account's id, the id the room shows for me) and is not mine: a mention of me, an
 *  « @everyone », an « @activity » whose frozen participants hold me, or a reply to one of my messages (someone
 *  answers me). Everything is in the message: no list of members nor activity is needed. The chat's mark, and the
 *  blue unread badges (unread.ts: the drawer's, and the extension icon's, counted by the server). */
export function mentionsMe(m: MentioningMessage, me: string): boolean {
  if (!me || m.from === me) return false;
  if (m.reply?.from === me) return true;
  const participants = participantsOf(m.data);
  return mentionsOf(m.data).some(x => mentionTargets(x, me, participants));
}
