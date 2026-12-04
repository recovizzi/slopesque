// The pure parts of a chat message: its view, what a reply quotes, what a chat poll shows, the credit line's data.
import { youtubeId } from '@slopesque/engines';
import {
  docTitle,
  gifRefOf,
  mentionsOf,
  RETENTION,
  richDoc,
  type ChatPollView,
  type DocPicture,
  type LinkPreview,
  type MediaView,
  type MessageView,
  type PollAnswer,
  type Quote,
  type RichDoc,
  YOUTUBE_ID,
} from '@slopesque/shared';
import type { messages } from '../db/schema.js';

export type Row = typeof messages.$inferSelect;
/** What a credit line keeps (the interface reads it from the message's data). */
export type CreditData = { by: string; to: string; delta: number; tier: string; words: string };

/** How much of the quoted message's text a quote keeps. */
const QUOTE_LENGTH = 200;

/** The document a row of kind `doc` keeps (null: another kind), read again by the schema: a document kept before a new
 *  attribute gets its default (openspec: add-richtext-app, decision 12: no alignment written, left and top). */
export function docOf(m: Row): RichDoc | null {
  if (m.kind !== 'doc') return null;
  const kept = (m.data as { doc?: unknown } | null)?.doc;
  if (!kept) return null;
  const read = richDoc.safeParse(kept);
  return read.success ? read.data : (kept as RichDoc);
}

/** What a reply shows of the message it answers; `gone` once it is deleted (more than 30 days old), `removed` once its
 *  author took its picture off with no text left (openspec: add-message-edit); a Texte riche document, its shown title
 *  without mention (openspec: add-richtext-app). Its mentions (openspec: add-mentions)
 *  come along, so the quote shows each player's current name even when the quoted message is not loaded: those that
 *  end within the text kept, a mention cut by it dropped (its « @… » then stays text). */
export function quote(id: number, m: Row | undefined): Quote {
  if (!m) return { id, from: null, text: '', kind: 'text', gone: true, expired: false, removed: false, mentions: [] };
  const removed = m.kind === 'removed';
  // a chat image older than a week is gone: the quote says it (« Image expirée »)
  const expired = !removed && m.mediaKind === 'image' && Date.now() - m.createdAt.getTime() > RETENTION.chatImages;
  const doc = docOf(m);
  const text = doc ? docTitle(doc) : m.text.slice(0, QUOTE_LENGTH);
  const mentions = doc ? [] : mentionsOf(m.data).filter(x => x.at + x.len <= text.length);
  return {
    id,
    from: m.authorId,
    text,
    kind: m.mediaKind ?? m.kind,
    gone: false,
    expired,
    removed,
    mentions,
  };
}

/** A stored picture as a message shows it: its address and size, its large version's address (null without one). */
export type StoredPic = {
  src: string;
  w: number;
  h: number;
  full: string | null;
  animated: boolean;
  frames: number;
};

/** A message as everyone sees it: its reactions, the quote it answers, its picture (`pic`: our stored one, when found);
 *  a document, its shown title as its text and its pictures (`pictures`, view-batch.ts) in its data. */
export function messageView(
  m: Row,
  reactions: Record<string, string[]>,
  reply: Quote | null,
  pic: StoredPic | undefined,
  me: string | null,
  pictures?: Record<string, DocPicture | null>,
): MessageView {
  const { preview, ...data } = (m.data ?? {}) as {
    preview?: LinkPreview;
    chatPoll?: unknown;
    pictures?: unknown;
    doc?: RichDoc;
  };
  if (m.kind === 'poll' && data.chatPoll) data.chatPoll = chatPollView(storedPoll(data.chatPoll), me);
  const doc = docOf(m);
  if (doc) {
    data.doc = doc; // read again: a kept document gets the attributes added since
    data.pictures = pictures ?? {};
  }
  // a link's preview older than a week: its text stays, its picture (deleted after a week) no longer shown
  const old = Date.now() - m.createdAt.getTime() > RETENTION.linkPreviews;
  return {
    id: m.id,
    from: m.authorId,
    kind: m.kind as MessageView['kind'],
    text: doc ? docTitle(doc) : m.text,
    at: m.createdAt.getTime(),
    reply,
    reactions,
    data: Object.keys(data).length ? data : null,
    preview: preview ? previewView(preview, old) : null,
    media: mediaView(m, pic),
    scope: m.scope,
    editedAt: m.editedAt?.getTime() ?? null,
  };
}

/** A video's YouTube id, read again from its link: a preview kept before had a player's address instead (`embed`). */
function playable(url: string) {
  const id = youtubeId(url);
  return id && YOUTUBE_ID.test(id) ? id : null;
}

/** A link's preview as kept in the message's data (open jsonb, and the Redis cache of a week: kept before each field
 *  was always written), every field set; its picture dropped after a week (deleted with the « preview » pictures); a
 *  video's YouTube id read from its link (openspec: fix-chat-youtube). */
export function previewView(p: LinkPreview, old: boolean): LinkPreview {
  return {
    kind: p.kind,
    url: p.url,
    site: p.site,
    title: p.title,
    text: p.text ?? null,
    image: old ? null : (p.image ?? null),
    youtube: p.kind === 'video' ? playable(p.url) : null,
  };
}

/** A message's picture: a GIF's link, or our stored picture; gone (src null) once deleted, or for a chat image more
 *  than 7 days after this message (even when the same picture was sent again since); what it was once its author took
 *  it off (a message of kind `removed`). */
function mediaView(m: Row, pic?: StoredPic): MediaView | null {
  if (!m.mediaKind) return null;
  const kind = m.mediaKind as MediaView['kind'];
  if (m.kind === 'removed')
    return { kind, src: null, full: null, animated: false, frames: 0, w: 0, h: 0, gif: null, removed: true };
  if (m.mediaKind === 'gif' && m.gif) {
    const g = gifRefOf(m.gif); // kept before `original` existed: null
    return { kind: 'gif', src: g.url, full: null, animated: true, frames: 0, w: g.w, h: g.h, gif: g, removed: false };
  }
  const expired = m.mediaKind === 'image' && Date.now() - m.createdAt.getTime() > RETENTION.chatImages;
  return pic && !expired
    ? { kind, ...pic, gif: null, removed: false }
    : { kind, src: null, full: null, animated: false, frames: 0, w: 0, h: 0, gif: null, removed: false };
}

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
/** A chat poll as read from its message: one kept before add-poll-app (a poll continued from the activity: its `host`,
 *  no minimum) has its host for author and a minimum of 1. */
export function storedPoll(raw: unknown): StoredChatPoll {
  const p = raw as Partial<StoredChatPoll> & Pick<StoredChatPoll, 'poll' | 'deadline'> & { host?: string | null };
  return {
    poll: p.poll,
    author: p.author ?? p.host ?? null,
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
  return { ...view, data: { ...view.data, chatPoll: chatPollView(cp, me) } };
}
