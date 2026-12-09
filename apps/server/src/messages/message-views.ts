// The pure parts of a chat message: its view, and what a reply quotes (the data a kind shows by reader: kind-views.ts).
import { youtubeId } from '@slopesque/engines';
import {
  docTitle,
  gifRefOf,
  mentionsOf,
  RETENTION,
  richDoc,
  type CreditMessageData,
  type DocPicture,
  type LinkPreview,
  type MediaView,
  type MessageView,
  type Quote,
  type RichDoc,
  YOUTUBE_ID,
} from '@slopesque/shared';
import type { MessageData, messages } from '../db/schema.js';
import type { Reader } from './kind-views.js';

export type Row = typeof messages.$inferSelect;
/** What a credit line keeps (the interface reads it from the message's data). */
export type CreditData = CreditMessageData;

/** How much of the quoted message's text a quote keeps. */
const QUOTE_LENGTH = 200;

/** The document a row of kind `doc` keeps (null: another kind), read again by the schema: a document kept before a new
 *  attribute gets its default (openspec: add-richtext-app, decision 12: no alignment written, left and top). The
 *  re-reading can go once no document older than the messages' 30 days (RETENTION.messages) was written before the
 *  attribute — 30 days after the release that writes it. */
export function docOf(m: Row): RichDoc | null {
  if (m.kind !== 'doc') return null;
  const kept = m.data?.doc;
  if (!kept) return null;
  const read = richDoc.safeParse(kept);
  return read.success ? read.data : kept;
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
  frameCount: number;
};

/** The fields of a message's `data` that a view carries as they are kept (the others are built or left out). */
const SHARED_DATA = [
  'vote',
  'by',
  'to',
  'delta',
  'tier',
  'words',
  'mentions',
  'participants',
  'literal',
  'proposal',
] as const;

/** What a message's `data` shows in its view, field by field: the fields of its kind, never the link preview (a view
 *  of its own), what its kind shows its reader (a poll's answers as he may see them: `reader.kinds`), a document read
 *  again by the schema with its pictures. */
function dataView(m: Row, doc: RichDoc | null, reader: Reader, pictures?: Record<string, DocPicture | null>) {
  const kept: MessageData = m.data ?? {};
  const data: Record<string, unknown> = {};
  for (const key of SHARED_DATA) if (kept[key] !== undefined) data[key] = kept[key];
  const own = reader.kinds.get(m.kind);
  if (own) Object.assign(data, own(kept, reader.me));
  if (doc) {
    data.doc = doc; // read again: a kept document gets the attributes added since
    data.pictures = pictures ?? {};
    data.mentions = kept.mentions ?? [];
    data.participants = docParticipants(m.authorId, kept.participants);
  }
  return data;
}

/** The players a document concerns (openspec: update-wire-names, decision 4): its author first — none once his
 *  account is deleted —, then the participants frozen for its « @activity » (kept without him), each once. */
export const docParticipants = (author: string | null, frozen: readonly string[] = []) => [
  ...new Set(author ? [author, ...frozen] : frozen),
];

/** A message as its reader sees it: its reactions, the quote it answers, its picture (`pic`: our stored one, when
 *  found); a document, its shown title as its text and its pictures (`pictures`, view-batch.ts) in its data. */
export function messageView(
  m: Row,
  reactions: Record<string, string[]>,
  reply: Quote | null,
  pic: StoredPic | undefined,
  reader: Reader,
  pictures?: Record<string, DocPicture | null>,
): MessageView {
  const { preview } = m.data ?? {};
  const doc = docOf(m);
  const data = dataView(m, doc, reader, pictures);
  // a link's preview older than a week: its text stays, its picture (deleted after a week) no longer shown
  const old = Date.now() - m.createdAt.getTime() > RETENTION.linkPreviews;
  // the data the store writes for each kind (MessageDataOf), which the row's jsonb column does not tell the compiler
  return {
    id: m.id,
    from: m.authorId,
    kind: m.kind,
    text: doc ? docTitle(doc) : m.text,
    at: m.createdAt.getTime(),
    reply,
    reactions,
    data: Object.keys(data).length ? data : null,
    preview: preview ? previewView(preview, old) : null,
    media: mediaView(m, pic),
    scope: m.scope,
    editedAt: m.editedAt?.getTime() ?? null,
  } as MessageView;
}

/** A video's YouTube id, read again from its link: a preview kept before had a player's address instead (`embed`). The
 *  re-reading can go 30 days after the release that writes `videoId` (the messages' retention; the Redis cache is a
 *  week). */
function playable(url: string) {
  const id = youtubeId(url);
  return id && YOUTUBE_ID.test(id) ? id : null;
}

/** A link's preview as kept in the message's data (open jsonb, and the Redis cache of a week: kept before each field
 *  was always written), every field set; its picture dropped after a week (deleted with the « preview » pictures); a
 *  video's YouTube id read from its link (openspec: fix-chat-youtube). Defaulting `text` and `image` can go 30 days
 *  after the release that always writes them (the messages' retention). */
export function previewView(p: LinkPreview, old: boolean): LinkPreview {
  return {
    kind: p.kind,
    url: p.url,
    site: p.site,
    title: p.title,
    text: p.text ?? null,
    image: old ? null : (p.image ?? null),
    videoId: p.kind === 'video' ? playable(p.url) : null,
  };
}

/** A message's picture: a GIF's link, or our stored picture; gone (src null) once deleted, or for a chat image more
 *  than 7 days after this message (even when the same picture was sent again since); what it was once its author took
 *  it off (a message of kind `removed`). */
function mediaView(m: Row, pic?: StoredPic): MediaView | null {
  if (!m.mediaKind) return null;
  const kind = m.mediaKind as MediaView['kind'];
  if (m.kind === 'removed')
    return { kind, src: null, full: null, animated: false, frameCount: 0, w: 0, h: 0, gif: null, removed: true };
  if (m.mediaKind === 'gif' && m.gif) {
    // a GIF kept before `original` existed gets its deduced one; this can go 30 days after the release that always
    // writes `original` (the messages' retention)
    const g = gifRefOf(m.gif);
    return {
      kind: 'gif',
      src: g.url,
      full: null,
      animated: true,
      frameCount: 0,
      w: g.w,
      h: g.h,
      gif: g,
      removed: false,
    };
  }
  const expired = m.mediaKind === 'image' && Date.now() - m.createdAt.getTime() > RETENTION.chatImages;
  return pic && !expired
    ? { kind, ...pic, gif: null, removed: false }
    : { kind, src: null, full: null, animated: false, frameCount: 0, w: 0, h: 0, gif: null, removed: false };
}
