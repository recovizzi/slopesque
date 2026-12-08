// What the players see of a proposition (openspec: add-proposals-app), pure: its card and its full view — `author` the
// author's account id, as a message's `from` (null: a deleted account, « un ancien joueur »), its pictures read from
// its stored ones, my view of its ratings given by the caller (Proposals.ratingOf: rule 4) —, a line of the CSV
// export (every average: decision 11), and the chat line that announces it.
import { Proposals } from '@slopesque/engines';
import {
  cardBlocks,
  docLinks,
  docMedia,
  docText,
  mentionsOf,
  richDoc,
  type DocPicture,
  type MemberMention,
  type ProposalCardView,
  type ProposalExportRow,
  type ProposalMessageData,
  type ProposalThumbnail,
  type ProposalView,
  type RichDoc,
} from '@slopesque/shared';
import { pictureOf } from '../../messages/view-batch.js';
import type { MediaService } from '../../media/media.service.js';
import type { MediaRow, ProposalRow } from './proposal-store.js';

/** How a stored picture is shown (MediaService.shown). */
export type Shown = MediaService['shown'];

/** Its document, read again by the schema: one kept before a new attribute gets its default (as the chat's docOf). */
function docOf(row: ProposalRow): RichDoc {
  const read = richDoc.safeParse(row.data.doc);
  return read.success ? read.data : row.data.doc;
}

/** The pictures `doc` shows, by ref: an image with its large version, a sticker without; null once gone. */
function picturesOf(doc: RichDoc, stored: ReadonlyMap<string, MediaRow>, shown: Shown) {
  const out: Record<string, DocPicture | null> = {};
  for (const m of docMedia(doc)) {
    if (!m.ref) continue;
    const row = stored.get(m.ref);
    out[m.ref] = row ? pictureOf(shown(row), m.kind === 'image') : null;
  }
  return out;
}

/** The card's thumbnail: its first media's picture (a GIF: its provider's link, moving), null when none or gone — as
 *  the chat's card (the web's thumbOf). */
function thumbOf(doc: RichDoc, pictures: Record<string, DocPicture | null>): ProposalThumbnail | null {
  const m = docMedia(doc)[0];
  if (!m) return null;
  if (m.kind === 'gif') return m.gif ? { src: m.gif.url, animated: true } : null;
  const p = m.ref ? pictures[m.ref] : null;
  return p ? { src: p.src, animated: p.animated } : null;
}

/** A proposition's card as one player sees it (`rating`: his view of its ratings). Its pictures: those its first lines
 *  need (the thumbnail stands apart). */
export function cardView(
  row: ProposalRow,
  stored: ReadonlyMap<string, MediaRow>,
  shown: Shown,
  rating: Proposals.Rating,
): ProposalCardView {
  const doc = docOf(row),
    card = cardBlocks(doc);
  return {
    id: row.id,
    author: row.authorId,
    at: row.createdAt.getTime(),
    editedAt: row.editedAt?.getTime() ?? null,
    title: row.title,
    cardBlocks: card,
    thumbnail: thumbOf(doc, picturesOf(doc, stored, shown)),
    pictures: picturesOf({ ...doc, content: card }, stored, shown),
    mentions: mentionsOf(row.data),
    rating,
  };
}

/** A proposition read in full: its card, its whole document and every picture of it. */
export function fullView(
  row: ProposalRow,
  stored: ReadonlyMap<string, MediaRow>,
  shown: Shown,
  rating: Proposals.Rating,
): ProposalView {
  const doc = docOf(row);
  return { ...cardView(row, stored, shown, rating), pictures: picturesOf(doc, stored, shown), doc };
}

/** A line of the CSV export: every average and count (decision 11, the deliberate exception to rule 4), `mine` the
 *  caller's rating; the document's plain text without its title, its media, its links. */
export function exportRow(row: ProposalRow, values: readonly Proposals.RatingValue[], me: string): ProposalExportRow {
  const doc = docOf(row);
  return {
    id: row.id,
    title: row.title,
    author: row.authorId,
    at: row.createdAt.getTime(),
    editedAt: row.editedAt?.getTime() ?? null,
    text: docText({ ...doc, title: '' }).text,
    imageCount: docMedia(doc).length,
    links: docLinks(doc),
    count: values.length,
    average: Proposals.averageOf(values),
    mine: values.find(v => v.who === me)?.value ?? null,
  };
}

/** The chat line « a publié une proposition : « titre » » (the chat puts its author's name before it), and when members
 *  are mentioned (`mentioned`: each once, with his current name) « dans laquelle vous êtes cité @Max @Inès », each
 *  « @Name » a mention of the line (mentionsMe: the mention's notification). */
export function lineOf(
  id: number,
  title: string,
  mentioned: readonly { id: string; name: string }[],
): { text: string; data: ProposalMessageData } {
  let text = `a publié une proposition : « ${title} »`;
  const mentions: MemberMention[] = [];
  if (mentioned.length) text += ' dans laquelle vous êtes cité';
  for (const m of mentioned) {
    text += ' ';
    mentions.push({ id: m.id, at: text.length, len: m.name.length + 1 });
    text += `@${m.name}`;
  }
  return { text, data: { proposal: { id, title }, mentions } };
}
