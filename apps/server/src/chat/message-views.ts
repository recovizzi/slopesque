// The pure parts of a chat message: its view, what a reply quotes, what a chat poll shows, the credit line's data.
import {
  gifRefOf,
  mentionsOf,
  RETENTION,
  type ChatPollView,
  type LinkPreview,
  type MediaView,
  type MessageView,
  type PollAnswer,
  type Quote,
} from '@slopesque/shared';
import type { messages } from '../db/schema.js';

export type Row = typeof messages.$inferSelect;
/** What a credit line keeps (the interface reads it from the message's data). */
export type CreditData = { by: string; to: string; delta: number; tier: string; words: string };

/** How much of the quoted message's text a quote keeps. */
const QUOTE_LENGTH = 200;

/** What a reply shows of the message it answers; `gone` once it is deleted (more than 30 days old), `removed` once its
 *  author took its picture off with no text left (openspec: add-message-edit). Its mentions (openspec: add-mentions)
 *  come along, so the quote shows each player's current name even when the quoted message is not loaded: those that
 *  end within the text kept, a mention cut by it dropped (its « @… » then stays text). */
export function quote(id: number, m: Row | undefined): Quote {
  if (!m) return { id, from: null, text: '', kind: 'text', gone: true, expired: false, removed: false, mentions: [] };
  const removed = m.kind === 'removed';
  // a chat image older than a week is gone: the quote says it (« Image expirée »)
  const expired = !removed && m.mediaKind === 'image' && Date.now() - m.createdAt.getTime() > RETENTION.chatImages;
  const text = m.text.slice(0, QUOTE_LENGTH);
  const mentions = mentionsOf(m.data).filter(x => x.at + x.len <= text.length);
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

/** A message as everyone sees it: its reactions, the quote it answers, its picture (`pic`: our stored one, when found). */
export function messageView(
  m: Row,
  reactions: Record<string, string[]>,
  reply: Quote | null,
  pic?: StoredPic,
): MessageView {
  const { preview, ...data } = (m.data ?? {}) as { preview?: LinkPreview; chatPoll?: unknown };
  if (m.kind === 'poll' && data.chatPoll) data.chatPoll = chatPollView(data.chatPoll as StoredChatPoll);
  // a link's preview older than a week: its text stays, its picture (deleted after a week) no longer shown
  const old = Date.now() - m.createdAt.getTime() > RETENTION.linkPreviews;
  return {
    id: m.id,
    from: m.authorId,
    kind: m.kind as MessageView['kind'],
    text: m.text,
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

/** A link's preview as kept in the message's data (open jsonb, and the Redis cache of a week: kept before each field
 *  was always written), every field set; its picture dropped after a week (deleted with the « preview » pictures). */
export function previewView(p: LinkPreview, old: boolean): LinkPreview {
  return {
    kind: p.kind,
    url: p.url,
    site: p.site,
    title: p.title,
    text: p.text ?? null,
    image: old ? null : (p.image ?? null),
    embed: p.embed ?? null,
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
