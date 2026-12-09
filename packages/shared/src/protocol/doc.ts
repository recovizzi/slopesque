// The Texte riche documents (openspec: add-richtext-app): sent from the app into the chat as a message of kind `doc`,
// edited by their author 15 minutes after sending, or 15 minutes after he opened the edit (message-edit.ts). The
// document's shape is rich-doc.ts's; what the server refuses besides is checkDoc's (rich-doc-text.ts).
import { z } from 'zod';
import { rowId } from './common.js';
import type { Mention } from '../mentions.js';
import { richDoc, type RichDoc } from '../rich-doc.js';

/** A picture of a document as its message shows it (an image of the chat, a sticker): its address, its large version
 *  (the viewer's; null without one), its size, whether it moves. */
export interface DocPicture {
  src: string;
  full: string | null;
  w: number;
  h: number;
  animated: boolean;
}

/** A document's message's `data`: the document, its pictures by `ref` (null: gone — an image past its week, a sticker
 *  deleted), its mentions (where they are in the document's text: mentionsMe reads them; empty without one) and the
 *  players it concerns: its author first (none once his account is deleted), then, for an « @activity », the
 *  participants frozen when it was sent. The message's `text` in a view is the document's shown title (docTitle). */
export interface DocMessageData {
  doc: RichDoc;
  pictures: Record<string, DocPicture | null>;
  mentions: Mention[];
  participants: string[];
}

export const docIntents = {
  'doc:post': z.object({ doc: richDoc }),
  /** My document's edit opened in the app: the server notes when, and answers until when it accepts the save. */
  'doc:start-edit': z.object({ id: rowId }),
  'doc:edit': z.object({ id: rowId, doc: richDoc }),
} as const;

export interface DocResults {
  /** The document's message. */
  'doc:post': { id: number };
  /** Until when (ms, the server's clock) the save is accepted. */
  'doc:start-edit': { until: number };
  'doc:edit': null;
}
