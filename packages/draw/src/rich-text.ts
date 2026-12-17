// What the drawing model reads and writes of a rich layer's text (schema/rich.ts), the one place that names the nodes
// of the rich text's « livre » dialect (`BookDoc`, @slopesque/shared rich-doc-book.ts): paragraphs whose attributes
// are their alignment and spacing (`align`, `leading`: null, the document's), text runs whose marks are `bold`,
// `italic`, `underline`, `strike`, `highlight` and `textStyle` (`color` '#rrggbb', `font` a font reference, `size` in
// points: each null, the document's), and pictures between the blocks (`media`, its `ref` a blob of the document).
// Enough for a plain text to become rich and back (ops/rich.ts) and for the blobs its pictures name to be the
// document's; the rest of the dialect is its host's.
import type { FontRef } from '@slopesque/shared';
import { FONT_KEYS, FONT_NAME_MAX } from './schema/parts.js';
import type { BlobId, FontKey, RichDoc, RichMark, RichNode, TextFont } from './types.js';

/** The dialect's version and name this model writes. */
export const RICH_DOC_VERSION = 1;
export const RICH_DIALECT = 'book';
/** The dialect's bounds on a size (points) and a line's spacing (a factor of the size). */
export const RICH_SIZE = { min: 4, max: 400 } as const;
export const RICH_LEADING = { min: 0.8, max: 3 } as const;

const BLOB = /^[0-9a-f]{64}$/;
const COLOUR = /^#[0-9a-f]{6}$/;

/** A font as the dialect names it (the shared `FontRef`): a bundled one, or one the book brought (its family). A text
 *  layer keeps its font as a string (`TextFont`: a key, or `book:<family>`), the document's own encoding; these two
 *  functions go from one to the other. */
export type RichFont = FontRef;

const BOOK = 'book:';
const isKey = (x: unknown): x is FontKey => (FONT_KEYS as readonly unknown[]).includes(x);

/** A text layer's font (a string: `inter`, `book:<family>`) as the dialect names it. */
export const richFontOf = (f: TextFont): RichFont =>
  isKey(f) ? { kind: 'builtin', key: f } : { kind: 'book', family: f.slice(BOOK.length) };

/** The dialect's font as a text layer's; null when a layer cannot hold it (an unknown key, a family too long). */
export function textFontOf(f: unknown): TextFont | null {
  if (typeof f !== 'object' || f === null || !('kind' in f)) return null;
  if (f.kind === 'builtin') return 'key' in f && isKey(f.key) ? f.key : null;
  if (f.kind !== 'book' || !('family' in f) || typeof f.family !== 'string') return null;
  const family = f.family.trim();
  return family && family.length <= FONT_NAME_MAX ? `${BOOK}${family}` : null;
}

/** A paragraph's horizontal alignment. */
export type RichAlign = 'left' | 'center' | 'right' | 'justify';

/** A run's style: what a plain text has of it. */
export interface RunStyle {
  font: TextFont;
  /** Points. */
  size: number;
  /** '#rrggbb'. */
  colour: string;
  bold: boolean;
  italic: boolean;
}

/** A line of a plain text as a paragraph: its words, its style, its alignment and spacing (null: the document's). */
export interface RichLine {
  text: string;
  style: RunStyle;
  align: RichAlign;
  leading: number | null;
}

/** Every node of the tree, depth first. */
function* nodes(list: readonly RichNode[]): Generator<RichNode> {
  for (const n of list) {
    yield n;
    if (n.content) yield* nodes(n.content);
  }
}

/** The blobs the text's pictures name (a `media` node's `ref`), each once. */
export function richBlobs(doc: RichDoc): BlobId[] {
  const out = new Set<BlobId>();
  for (const n of nodes(doc.content)) {
    const ref = n.type === 'media' ? n.attrs?.ref : null;
    if (typeof ref === 'string' && BLOB.test(ref)) out.add(ref);
  }
  return [...out];
}

/** Nothing written: no text, no picture (empty paragraphs at most). */
export const richIsEmpty = (doc: RichDoc): boolean =>
  ![...nodes(doc.content)].some(n => (n.type === 'text' && n.text) || n.type === 'media');

const clamp = (n: number, r: { min: number; max: number }) => Math.min(r.max, Math.max(r.min, n));

const marksOf = (s: RunStyle): RichMark[] => [
  ...(s.bold ? [{ type: 'bold' }] : []),
  ...(s.italic ? [{ type: 'italic' }] : []),
  { type: 'textStyle', attrs: { color: s.colour, font: richFontOf(s.font), size: clamp(s.size, RICH_SIZE) } },
];

const EMPTY = { type: 'paragraph', attrs: { align: null, leading: null }, content: [] };

/** A document of these lines, a paragraph each (an empty line: an empty paragraph; none: one empty paragraph). */
export function richOfLines(lines: readonly RichLine[]): RichDoc {
  const paragraphs = lines.map(l => ({
    type: 'paragraph',
    attrs: {
      align: l.align === 'left' ? null : l.align,
      leading: l.leading === null ? null : clamp(l.leading, RICH_LEADING),
    },
    content: l.text ? [{ type: 'text', text: l.text, marks: marksOf(l.style) }] : [],
  }));
  return { v: RICH_DOC_VERSION, dialect: RICH_DIALECT, content: paragraphs.length ? paragraphs : [EMPTY] };
}

/** A run's style read from its marks, what they do not say taken from `base`; `lossy` when a mark a plain text cannot
 *  hold is there (underline, strike, highlight, a font a layer cannot name). */
function styleOf(marks: readonly RichMark[] | undefined, base: RunStyle): { style: RunStyle; lossy: boolean } {
  const style = { ...base, bold: false, italic: false };
  let lossy = false;
  for (const m of marks ?? []) {
    if (m.type === 'bold') style.bold = true;
    else if (m.type === 'italic') style.italic = true;
    else if (m.type !== 'textStyle') lossy = true;
    else {
      const { color, font, size } = m.attrs ?? {};
      if (typeof color === 'string' && COLOUR.test(color)) style.colour = color;
      if (font != null) {
        const f = textFontOf(font);
        if (f) style.font = f;
        else lossy = true;
      }
      if (typeof size === 'number' && Number.isFinite(size) && size > 0) style.size = size;
    }
  }
  return { style, lossy };
}

const sameStyle = (a: RunStyle, b: RunStyle) =>
  a.font === b.font && a.size === b.size && a.colour === b.colour && a.bold === b.bold && a.italic === b.italic;

/** The text of an inline node (a line break: a new line; anything else: nothing). */
const inlineText = (n: RichNode) => (n.type === 'text' ? (n.text ?? '') : n.type === 'hardBreak' ? '\n' : '');

/** The document as plain lines: each block's text on its lines (a list's items, a quote's blocks, one after the
 *  other), the first run's style (`base`: the document's own, for what a run does not say) and each paragraph's
 *  alignment and spacing; `lossy` when that loses something — several styles, a mark a plain text has not, a block
 *  that is not a paragraph, a picture. */
export function plainOfRich(doc: RichDoc, base: RunStyle): { lines: RichLine[]; lossy: boolean } {
  let lossy = false;
  let first: RunStyle | null = null;
  const lines: RichLine[] = [];
  const block = (b: RichNode) => {
    if (b.type === 'paragraph' || b.type === 'heading') {
      if (b.type === 'heading') lossy = true;
      const runs = b.content ?? [];
      for (const r of runs) {
        if (r.type !== 'text') {
          if (r.type !== 'hardBreak') lossy = true;
          continue;
        }
        const s = styleOf(r.marks, base);
        if (s.lossy) lossy = true;
        if (!first) first = s.style;
        else if (!sameStyle(first, s.style)) lossy = true;
      }
      const align = b.attrs?.align;
      const leading = b.attrs?.leading;
      lines.push({
        text: runs.map(inlineText).join(''),
        style: first ?? base,
        align: align === 'center' || align === 'right' || align === 'justify' ? align : 'left',
        leading: typeof leading === 'number' && leading > 0 ? leading : null,
      });
      return;
    }
    lossy = true;
    for (const c of b.content ?? []) block(c);
  };
  for (const b of doc.content) block(b);
  return { lines, lossy };
}
