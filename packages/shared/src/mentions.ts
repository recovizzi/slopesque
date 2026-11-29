// Mentions in a player's message (openspec: add-mentions). The text keeps a readable « @Léa » as it was written; the
// message's `data.mentions` says who each one targets: the member's id (MemberView.id, the account's id the room
// already receives in every message's `from`, usable for nothing but naming a member), where it starts in the text
// and its length. The client finds them as it sends (findMentions); the server keeps only those it checks
// (checkMentions: a member of the room, « @ » and his current name at that place); everyone reads them back with
// mentionsOf, which trusts nothing in `data`; and mentionsMe says whether a message mentions me (the chat's mark, the
// blue unread badges). No import: the extension's service worker bundles it with unread.ts.

/** At most this many mentions in one message (more are refused by the intent's schema). */
export const MAX_MENTIONS = 10;

/** A mention in a message's text: `text.slice(at, at + len)` is « @ » and the name written when it was sent. */
export interface Mention {
  id: string;
  at: number;
  len: number;
}
/** What the client claims: who, and where the « @ » is (the server measures the rest). */
export interface MentionClaim {
  id: string;
  at: number;
}

const WORD = /[\p{L}\p{N}_]/u;
/** « @name » at `at` stands alone: no letter right before the « @ » (an address), none right after the name. */
const standsAt = (text: string, at: number, name: string) =>
  name !== '' &&
  text.startsWith(`@${name}`, at) &&
  (at === 0 || !WORD.test(text[at - 1]!)) &&
  !WORD.test(text[at + 1 + name.length] ?? '');

/** The mentions written in `text`: each « @name » of a candidate (the longest name first: « @Léandre » is not
 *  « @Léa »; two candidates of the same name: the first one, the one picked from the suggestions), MAX_MENTIONS at
 *  most. */
export function findMentions(text: string, candidates: readonly { id: string; name: string }[]): MentionClaim[] {
  const byName = new Map<string, string>();
  for (const c of candidates) if (c.name && !byName.has(c.name)) byName.set(c.name, c.id);
  const names = [...byName.keys()].sort((a, b) => b.length - a.length);
  const out: MentionClaim[] = [];
  for (let at = text.indexOf('@'); at >= 0 && out.length < MAX_MENTIONS; at = text.indexOf('@', at + 1)) {
    const name = names.find(n => standsAt(text, at, n));
    if (name === undefined) continue;
    out.push({ id: byName.get(name)!, at });
    at += name.length;
  }
  return out;
}

/** The mentions the server keeps: each claimed id must be a member of the room (`names`: id → current name), else
 *  the message is refused (`stranger`); a claim whose place doesn't read « @ » and that member's current name (he
 *  renamed meanwhile, or the offset is wrong) is dropped, as is one that overlaps another. Sorted by place. */
export function checkMentions(
  text: string,
  claims: readonly MentionClaim[],
  names: ReadonlyMap<string, string>,
): { mentions: Mention[] } | { stranger: string } {
  const kept: Mention[] = [];
  for (const c of claims) {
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
  return { mentions };
}

/** A message's mentions, read from its `data` (anything the server or the device kept): only well-formed ones. */
export function mentionsOf(data: unknown): Mention[] {
  const list = (data as { mentions?: unknown } | null | undefined)?.mentions;
  if (!Array.isArray(list)) return [];
  return list.filter(
    (m): m is Mention =>
      typeof m === 'object' &&
      m !== null &&
      typeof (m as Mention).id === 'string' &&
      Number.isInteger((m as Mention).at) &&
      Number.isInteger((m as Mention).len) &&
      (m as Mention).at >= 0 &&
      (m as Mention).len > 1,
  );
}

/** What is read of a message to know whether it mentions me (a `MessageView` fits, and a row of the server's). */
export interface MentioningMessage {
  from: string | null;
  data?: unknown;
}

/** The message mentions me (`me`: my account's id, the id the room shows for me) and is not mine: the chat's mark, and
 *  the blue unread badges (unread.ts: the drawer's, and the extension icon's, counted by the server). */
export const mentionsMe = (m: MentioningMessage, me: string) =>
  !!me && m.from !== me && mentionsOf(m.data).some(x => x.id === me);
