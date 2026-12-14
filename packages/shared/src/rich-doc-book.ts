// The « livre » dialect of the Texte riche document (openspec: add-book-app, « Dialecte « livre » du document »): the
// text of a book's page, written in the rich text's box and kept in the page's drawing (a `rich` layer). The chat's
// document plus the styles a printed page needs — a text style (colour, font: a bundled one or one of the book's own,
// size in points), the highlight, a line's spacing and its justified alignment — and its pictures named by the
// fingerprint of a file of the book; less what a page cannot have: no title, mentions, room emoji (a typed emoji stays
// text), GIF, stickers, tables, checklists, code, links, nor the chat's 10 000 characters. Neither the server nor the
// chat ever sees it. Same shape rules as the chat's (rich-doc.ts): ProseMirror's shape, every field always written.
import { z } from 'zod';
import { FONT_KEYS, type FontKey } from './fonts.js';
import { RICH_DOC_LIMITS, type DocMediaAlign, type DocMediaSize } from './rich-doc.js';

/** What a book's document holds at most, and its styles' bounds: a size in points, a line's spacing (a factor of the
 *  size). */
export const BOOK_DOC_LIMITS = {
  nodes: RICH_DOC_LIMITS.nodes,
  depth: RICH_DOC_LIMITS.depth,
  media: RICH_DOC_LIMITS.media,
  caption: RICH_DOC_LIMITS.caption,
  family: 120,
  size: { min: 4, max: 400 },
  leading: { min: 0.8, max: 3 },
} as const;

/** A heading's size, a factor of the text's (the document's look sets them as CSS properties, so the rendering and
 *  the fitting read the same numbers). */
export const BOOK_HEADING_SCALE = { 1: 1.6, 2: 1.25 } as const;

/** A font: one of the bundled ones, or one the book brought (its family, as the book declares it). */
export type FontRef = { kind: 'builtin'; key: FontKey } | { kind: 'book'; family: string };
/** A colour, `#rrggbb` or `#rrggbbaa`, lower case. */
export type BookColour = string;

export type BookSimpleMark = 'bold' | 'italic' | 'underline' | 'strike';
/** A run's style: each part null when the document's own (the book's defaults). */
export interface BookTextStyle {
  color: BookColour | null;
  font: FontRef | null;
  /** In points. */
  size: number | null;
}
export type BookMark =
  | { type: BookSimpleMark }
  | { type: 'textStyle'; attrs: BookTextStyle }
  | { type: 'highlight'; attrs: { color: BookColour } };
export interface BookText {
  type: 'text';
  text: string;
  marks: BookMark[];
}
export type BookInline = BookText | { type: 'hardBreak' };

/** A line's alignment: the chat's, and justified (null: left). */
export type BookAlign = 'left' | 'center' | 'right' | 'justify';
/** A line's own: its alignment and its spacing (null: the document's). */
export interface BookLineAttrs {
  align: BookAlign | null;
  leading: number | null;
}
export interface BookListItem {
  type: 'listItem';
  content: BookBlock[];
}
export type BookBlock =
  | { type: 'paragraph'; attrs: BookLineAttrs; content: BookInline[] }
  | { type: 'heading'; attrs: BookLineAttrs & { level: 1 | 2 }; content: BookInline[] }
  | { type: 'blockquote'; content: BookBlock[] }
  | { type: 'bulletList'; content: BookListItem[] }
  | { type: 'orderedList'; attrs: { start: number }; content: BookListItem[] }
  | { type: 'horizontalRule' };
/** A picture between two blocks: a file of the book (`ref`: its SHA-256, lower-case hexadecimal). */
export interface BookMediaAttrs {
  kind: 'image';
  ref: string;
  size: DocMediaSize;
  align: DocMediaAlign;
  caption: string | null;
}
export interface BookMedia {
  type: 'media';
  attrs: BookMediaAttrs;
}
export type BookRootBlock = BookBlock | BookMedia;
export interface BookDoc {
  v: 1;
  dialect: 'book';
  content: BookRootBlock[];
}

const L = BOOK_DOC_LIMITS;
const many = <T extends z.ZodType>(item: T) => z.array(item).max(L.nodes);
const colour = z.string().regex(/^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/);
/** A file of the book: its SHA-256. */
export const BLOB_ID = /^[0-9a-f]{64}$/;

export const fontRef: z.ZodType<FontRef> = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('builtin'), key: z.enum(FONT_KEYS) }),
  z.strictObject({ kind: z.literal('book'), family: z.string().trim().min(1).max(L.family) }),
]);
const mark = z.discriminatedUnion('type', [
  z.strictObject({ type: z.enum(['bold', 'italic', 'underline', 'strike']) }),
  z.strictObject({
    type: z.literal('textStyle'),
    attrs: z.strictObject({
      color: colour.nullable(),
      font: fontRef.nullable(),
      size: z.number().min(L.size.min).max(L.size.max).nullable(),
    }),
  }),
  z.strictObject({ type: z.literal('highlight'), attrs: z.strictObject({ color: colour }) }),
]);
const text = z.strictObject({ type: z.literal('text'), text: z.string().min(1), marks: z.array(mark).max(6) });
const inline = z.discriminatedUnion('type', [text, z.strictObject({ type: z.literal('hardBreak') })]);
const line = {
  align: z.enum(['left', 'center', 'right', 'justify']).nullable(),
  leading: z.number().min(L.leading.min).max(L.leading.max).nullable(),
};

const block: z.ZodType<BookBlock> = z.lazy(() =>
  z.discriminatedUnion('type', [
    z.strictObject({ type: z.literal('paragraph'), attrs: z.strictObject(line), content: many(inline) }),
    z.strictObject({
      type: z.literal('heading'),
      attrs: z.strictObject({ ...line, level: z.union([z.literal(1), z.literal(2)]) }),
      content: many(inline),
    }),
    z.strictObject({ type: z.literal('blockquote'), content: many(block).min(1) }),
    z.strictObject({ type: z.literal('bulletList'), content: many(listItem).min(1) }),
    z.strictObject({
      type: z.literal('orderedList'),
      attrs: z.strictObject({ start: z.number().int().min(1).max(9999) }),
      content: many(listItem).min(1),
    }),
    z.strictObject({ type: z.literal('horizontalRule') }),
  ]),
);
const listItem: z.ZodType<BookListItem> = z.lazy(() =>
  z.strictObject({ type: z.literal('listItem'), content: many(block).min(1) }),
);
const media = z.strictObject({
  type: z.literal('media'),
  attrs: z.strictObject({
    kind: z.literal('image'),
    ref: z.string().regex(BLOB_ID),
    size: z.enum(['s', 'm', 'l']),
    align: z.enum(['left', 'center', 'right']),
    caption: z.string().trim().max(L.caption).nullable(),
  }),
});

/** A book's document: its shape, its nodes' count, its nesting and its pictures' count (checkBookDoc). */
export const bookDoc: z.ZodType<BookDoc> = z
  .strictObject({
    v: z.literal(1),
    dialect: z.literal('book'),
    content: many(z.union([media, block])).min(1),
  })
  .superRefine((doc, ctx) => {
    const why = checkBookDoc(doc);
    if (why) ctx.addIssue({ code: 'custom', message: why });
  });

/** An empty book document: one empty paragraph. */
export const emptyBookDoc = (): BookDoc => ({
  v: 1,
  dialect: 'book',
  content: [{ type: 'paragraph', attrs: { align: null, leading: null }, content: [] }],
});

type Node = BookRootBlock | BookInline | BookListItem;
function* walk(xs: readonly Node[], depth = 1): Generator<[Node, number]> {
  for (const x of xs) {
    yield [x, depth];
    if ('content' in x) yield* walk(x.content, depth + 1);
  }
}

/** What a well-shaped book document still may not be: too many nodes, nested too deep, too many pictures. Said in
 *  French, or null. */
export function checkBookDoc(doc: BookDoc): string | null {
  let nodes = 0,
    pictures = 0;
  for (const [x, depth] of walk(doc.content)) {
    if (++nodes > L.nodes) return 'Ce texte est trop long.';
    if (depth > 2 * L.depth + 2) return `Trop de niveaux de listes ou de citations (${L.depth} au plus).`;
    if (x.type === 'media' && ++pictures > L.media) return `${L.media} images au plus dans un texte.`;
  }
  return null;
}

/** The book's files the document shows (its pictures' fingerprints), each once, in their order. */
export const bookDocBlobs = (doc: BookDoc): string[] => [
  ...new Set(doc.content.flatMap(b => (b.type === 'media' ? [b.attrs.ref] : []))),
];

/** The fonts the document names (its runs' own; the book's default is the caller's), each once. */
export function bookDocFonts(doc: BookDoc): FontRef[] {
  const seen = new Map<string, FontRef>();
  for (const [x] of walk(doc.content))
    if (x.type === 'text')
      for (const m of x.marks)
        if (m.type === 'textStyle' && m.attrs.font) seen.set(JSON.stringify(m.attrs.font), m.attrs.font);
  return [...seen.values()];
}

/** The smallest size its text is drawn at, in points, before the fitting's scale: a run's own size, else the
 *  document's (`size`) times its heading's factor; null without any text. The fitting's alert reads it × the scale. */
export function minTextSize(doc: BookDoc, size: number): number | null {
  let min: number | null = null;
  const runs = (xs: readonly BookInline[], factor: number) => {
    for (const x of xs) {
      if (x.type !== 'text' || !x.text.trim()) continue;
      const own = x.marks.find(m => m.type === 'textStyle')?.attrs.size ?? null;
      const s = own ?? size * factor;
      min = min === null ? s : Math.min(min, s);
    }
  };
  const blocks = (xs: readonly BookRootBlock[]) => {
    for (const b of xs)
      if (b.type === 'paragraph') runs(b.content, 1);
      else if (b.type === 'heading') runs(b.content, BOOK_HEADING_SCALE[b.attrs.level]);
      else if (b.type === 'blockquote') blocks(b.content);
      else if (b.type === 'bulletList' || b.type === 'orderedList') for (const i of b.content) blocks(i.content);
  };
  blocks(doc.content);
  return min;
}

/** The CSS family of a font: a bundled one by its stack (given: the fonts' files are the web's), a book's own by its
 *  family, quoted (its quotes and backslashes left out). */
export function fontCss(f: FontRef, bundled: (key: FontKey) => string): string {
  if (f.kind === 'builtin') return bundled(f.key);
  return `'${f.family.replace(/['"\\]/g, '')}'`;
}
