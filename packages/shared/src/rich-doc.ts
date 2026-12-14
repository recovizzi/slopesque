// A Texte riche document (openspec: add-richtext-app, design decision 2): structured JSON in ProseMirror's shape — what
// Tiptap makes, cut down to the nodes, marks and attributes allowed, every field always written (`content: []`,
// `marks: []`) —, validated by the server (this schema, then checkDoc), rendered by React (never HTML). Version 1; a new
// kind of block is added to the union without making a kept document invalid (as the tables were).
// The pure helpers that read it (its text, its characters, its title, its media) are in rich-doc-text.ts; its « livre »
// dialect, which neither the server nor the chat sees, in rich-doc-book.ts.
import { z } from 'zod';
import { FONT_KEYS, type FontKey } from './fonts.js';
import { SPECIAL_MENTIONS } from './mentions.js';
import type { GifRef } from './protocol/chat.js';
import { gifRef } from './protocol/common.js';

/** The limits of a document: its characters (the text, `@Nom`, `:nom:`, captions; not the title nor the line breaks),
 *  the counter's warning, its media blocks, its mentions, its title, a caption, how deep lists and quotes nest, its
 *  nodes, a link's address. */
export const RICH_DOC_LIMITS = {
  chars: 10_000,
  warn: 9_000,
  media: 20,
  mentions: 30,
  title: 120,
  caption: 200,
  depth: 6,
  nodes: 5_000,
  href: 2_048,
  /** A table's columns and rows, and the tables of a document (a table's). */
  tableCols: 8,
  tableRows: 40,
  tables: 5,
} as const;

export type DocSimpleMark = 'bold' | 'italic' | 'underline' | 'strike' | 'code';
/** A text in one of the bundled fonts (FONT_KEYS: never a font of a book's own). */
export interface DocFontMark {
  type: 'font';
  attrs: { key: FontKey };
}
export type DocMark = { type: DocSimpleMark } | { type: 'link'; attrs: { href: string } } | DocFontMark;
export interface DocText {
  type: 'text';
  text: string;
  marks: DocMark[];
}
/** A mention of a member (`id`: his account's id) or of a group (`everyone`, `activity`); `label`: the name written
 *  (the server writes the member's current name when it is sent). */
export interface DocMention {
  type: 'mention';
  attrs: { id: string; label: string };
}
export type DocInline = DocText | { type: 'hardBreak' } | DocMention;

export type DocMediaKind = 'image' | 'gif' | 'sticker';
/** ⅓, ⅔ or the whole width of the sheet (a sticker: s 96 px, else 160 px, the chat's sizes). */
export type DocMediaSize = 's' | 'm' | 'l';
export type DocMediaAlign = 'left' | 'center' | 'right';
/** A picture between two blocks: an image of the chat (`ref`: its media id), a sticker of the room (`ref`: the
 *  sticker's id) or a GIF (`gif`: its provider's link, `ref` null); its caption (plain text; null: none). */
export interface DocMediaAttrs {
  kind: DocMediaKind;
  ref: string | null;
  gif: GifRef | null;
  size: DocMediaSize;
  align: DocMediaAlign;
  caption: string | null;
}
export interface DocMedia {
  type: 'media';
  attrs: DocMediaAttrs;
}
export interface DocListItem {
  type: 'listItem';
  content: DocBlock[];
}
export interface DocTaskItem {
  type: 'taskItem';
  attrs: { checked: boolean };
  content: DocBlock[];
}
/** A line's or a cell's horizontal alignment (null: the default, left). */
export type DocAlign = 'left' | 'center' | 'right';
/** A cell's vertical alignment (null: the default, top). */
export type DocVAlign = 'top' | 'middle' | 'bottom';
/** A block anywhere (in the document, a quote, a list's item); a paragraph and a heading with their alignment. */
export type DocBlock =
  | { type: 'paragraph'; attrs: { align: DocAlign | null }; content: DocInline[] }
  | { type: 'heading'; attrs: { level: 1 | 2; align: DocAlign | null }; content: DocInline[] }
  | { type: 'blockquote'; content: DocBlock[] }
  | { type: 'bulletList'; content: DocListItem[] }
  | { type: 'orderedList'; attrs: { start: number }; content: DocListItem[] }
  | { type: 'taskList'; content: DocTaskItem[] }
  | { type: 'codeBlock'; content: DocText[] }
  | { type: 'horizontalRule' };
/** What a cell holds: lines of text (no alignment of their own: the cell's), or a single media. */
export type DocCellBlock = { type: 'paragraph'; content: DocInline[] } | DocMedia;
export interface DocTableCell {
  type: 'tableCell' | 'tableHeader';
  attrs: { colspan: number; rowspan: number; align: DocAlign | null; valign: DocVAlign | null };
  content: DocCellBlock[];
}
export interface DocTableRow {
  type: 'tableRow';
  content: DocTableCell[];
}
/** A table, at the document's root only: its rows of cells (checkTable says the grid is whole). */
export interface DocTable {
  type: 'table';
  content: DocTableRow[];
}
/** A block of the document itself: a media and a table only there (never in a list nor a quote). */
export type DocRootBlock = DocBlock | DocMedia | DocTable;
export interface RichDoc {
  v: 1;
  title: string;
  content: DocRootBlock[];
}

const L = RICH_DOC_LIMITS;
const many = <T extends z.ZodType>(item: T) => z.array(item).max(L.nodes);
const simpleMark = z.strictObject({ type: z.enum(['bold', 'italic', 'underline', 'strike', 'code']) });
const linkMark = z.strictObject({ type: z.literal('link'), attrs: z.strictObject({ href: z.string().max(L.href) }) });
const fontMark = z.strictObject({ type: z.literal('font'), attrs: z.strictObject({ key: z.enum(FONT_KEYS) }) });
const mark = z.discriminatedUnion('type', [simpleMark, linkMark, fontMark]);
const text = z.strictObject({
  type: z.literal('text'),
  text: z
    .string()
    .min(1)
    .max(2 * L.chars),
  marks: z.array(mark).max(7),
});
/** A code block's text: no mark. */
const codeText = text.extend({ marks: z.array(mark).max(0) });
const mention = z.strictObject({
  type: z.literal('mention'),
  attrs: z.strictObject({
    id: z.union([z.uuid(), z.enum(SPECIAL_MENTIONS)]),
    label: z.string().min(1).max(64),
  }),
});
const align = z.enum(['left', 'center', 'right']).nullable();
/** An alignment written since the alignments came (a document kept before has none: null, the default). */
const alignKept = align.default(null);
const inline = z.discriminatedUnion('type', [text, z.strictObject({ type: z.literal('hardBreak') }), mention]);

const block: z.ZodType<DocBlock> = z.lazy(() =>
  z.discriminatedUnion('type', [
    z.strictObject({
      type: z.literal('paragraph'),
      attrs: z.strictObject({ align: alignKept }).default({ align: null }),
      content: many(inline),
    }),
    z.strictObject({
      type: z.literal('heading'),
      attrs: z.strictObject({ level: z.union([z.literal(1), z.literal(2)]), align: alignKept }),
      content: many(inline),
    }),
    z.strictObject({ type: z.literal('blockquote'), content: many(block).min(1) }),
    z.strictObject({ type: z.literal('bulletList'), content: many(listItem).min(1) }),
    z.strictObject({
      type: z.literal('orderedList'),
      attrs: z.strictObject({ start: z.number().int().min(1).max(9999) }),
      content: many(listItem).min(1),
    }),
    z.strictObject({ type: z.literal('taskList'), content: many(taskItem).min(1) }),
    z.strictObject({ type: z.literal('codeBlock'), content: many(codeText) }),
    z.strictObject({ type: z.literal('horizontalRule') }),
  ]),
);
const listItem: z.ZodType<DocListItem> = z.lazy(() =>
  z.strictObject({ type: z.literal('listItem'), content: many(block).min(1) }),
);
const taskItem: z.ZodType<DocTaskItem> = z.lazy(() =>
  z.strictObject({
    type: z.literal('taskItem'),
    attrs: z.strictObject({ checked: z.boolean() }),
    content: many(block).min(1),
  }),
);
const media = z.strictObject({
  type: z.literal('media'),
  attrs: z.strictObject({
    kind: z.enum(['image', 'gif', 'sticker']),
    ref: z.uuid().nullable(),
    gif: gifRef.nullable(),
    size: z.enum(['s', 'm', 'l']),
    align: z.enum(['left', 'center', 'right']),
    caption: z.string().trim().max(L.caption).nullable(),
  }),
});
/** A cell's line: no alignment of its own (the cell's). */
const paragraph = z.strictObject({ type: z.literal('paragraph'), content: many(inline) });
const cell = z.strictObject({
  type: z.enum(['tableCell', 'tableHeader']),
  attrs: z.strictObject({
    colspan: z.number().int().min(1).max(L.tableCols),
    rowspan: z.number().int().min(1).max(L.tableRows),
    align,
    valign: z.enum(['top', 'middle', 'bottom']).nullable().default(null),
  }),
  // lines of text, or one media alone
  content: z.union([z.array(paragraph).min(1).max(L.nodes), z.tuple([media])]),
});
const table = z.strictObject({
  type: z.literal('table'),
  content: z
    .array(
      z.strictObject({
        type: z.literal('tableRow'),
        content: z.array(cell).min(1).max(L.tableCols),
      }),
    )
    .min(1)
    .max(L.tableRows),
});
const rootBlock: z.ZodType<DocRootBlock> = z.lazy(() => z.union([media, table, block]));

/** A document as an intent carries it: its shape only (checkDoc says the rest: limits, links, media). */
export const richDoc: z.ZodType<RichDoc> = z.strictObject({
  v: z.literal(1),
  title: z.string().trim().max(L.title),
  content: many(rootBlock).min(1),
});

/** An empty document: one empty paragraph, no title. */
export const emptyDoc = (): RichDoc => ({
  v: 1,
  title: '',
  content: [{ type: 'paragraph', attrs: { align: null }, content: [] }],
});
