// The editor's JSON to a book's document, and back (openspec: add-book-app, « Dialecte « livre » du document »): the
// chat's conversion (convert.ts) for the book's dialect. To the document: the nodes, marks and attributes a book
// holds — bold, italic, underline, strike, its text style (colour, font, size: each part checked, an empty one
// dropped), its highlight, a line's alignment (justified too) and spacing —, every field written, a picture by the
// fingerprint of the book's file (one still on its way left out) and taken apart (the draft's `pictures`). Back: each
// picture with its address and size. Pure (convert-book.test.ts).
import {
  BLOB_ID,
  BOOK_DOC_LIMITS,
  fontRef,
  type BookAlign,
  type BookBlock,
  type BookInline,
  type BookLineAttrs,
  type BookListItem,
  type BookMark,
  type BookMedia,
  type BookRootBlock,
  type BookTextStyle,
} from '@slopesque/shared';
import { sameMarks, type MediaViewAttrs, type PmNode } from './convert';
import type { BookDraft } from './model';

const SIMPLE = new Set<string>(['bold', 'italic', 'underline', 'strike']);
const COLOUR = /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/;
const colour = (v: unknown) => (typeof v === 'string' && COLOUR.test(v) ? v : null);
const within = (v: unknown, b: { min: number; max: number }) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(Math.max(v, b.min), b.max) : null;

function styleOf(attrs: Record<string, unknown> = {}): BookTextStyle | null {
  const font = fontRef.safeParse(attrs.font);
  const s = {
    color: colour(attrs.color),
    font: font.success ? font.data : null,
    size: within(attrs.size, BOOK_DOC_LIMITS.size),
  };
  return s.color || s.font || s.size ? s : null;
}

function marksOf(n: PmNode): BookMark[] {
  const out: BookMark[] = [];
  for (const m of n.marks ?? [])
    if (SIMPLE.has(m.type)) out.push({ type: m.type as 'bold' | 'italic' | 'underline' | 'strike' });
    else if (m.type === 'textStyle') {
      const attrs = styleOf(m.attrs);
      if (attrs) out.push({ type: 'textStyle', attrs });
    } else if (m.type === 'highlight') {
      const color = colour(m.attrs?.color);
      if (color) out.push({ type: 'highlight', attrs: { color } });
    }
  return out;
}

function inline(xs: PmNode[] = []): BookInline[] {
  const out: BookInline[] = [];
  for (const x of xs)
    if (x.type === 'hardBreak') out.push({ type: 'hardBreak' });
    else if (x.type === 'text' && x.text) {
      const marks = marksOf(x),
        last = out.at(-1);
      if (last?.type === 'text' && sameMarks(last.marks, marks)) last.text += x.text;
      else out.push({ type: 'text', text: x.text, marks });
    }
  return out;
}

const ALIGNS = new Set<string>(['center', 'right', 'justify'] satisfies BookAlign[]);
const lineOf = (n: PmNode): BookLineAttrs => ({
  align: typeof n.attrs?.align === 'string' && ALIGNS.has(n.attrs.align) ? (n.attrs.align as BookAlign) : null,
  leading: within(n.attrs?.leading, BOOK_DOC_LIMITS.leading),
});
const items = (xs: PmNode[] = []): BookListItem[] =>
  xs.filter(x => x.type === 'listItem').map(x => ({ type: 'listItem', content: blocks(x.content) }));

function block(n: PmNode): BookBlock | null {
  switch (n.type) {
    case 'paragraph':
      return { type: 'paragraph', attrs: lineOf(n), content: inline(n.content) };
    case 'heading':
      return {
        type: 'heading',
        attrs: { ...lineOf(n), level: n.attrs?.level === 1 ? 1 : 2 },
        content: inline(n.content),
      };
    case 'blockquote':
      return { type: 'blockquote', content: blocks(n.content) };
    case 'bulletList':
      return { type: 'bulletList', content: items(n.content) };
    case 'orderedList': {
      const start = Number(n.attrs?.start ?? 1);
      return {
        type: 'orderedList',
        attrs: { start: Number.isInteger(start) && start > 0 ? start : 1 },
        content: items(n.content),
      };
    }
    case 'horizontalRule':
      return { type: 'horizontalRule' };
    default:
      return null;
  }
}
const blocks = (xs: PmNode[] = []): BookBlock[] => xs.map(block).filter((b): b is BookBlock => b !== null);

/** A picture as the document keeps it (its picture put apart), or null while it has no file of the book yet. */
function mediaFrom(n: PmNode, pictures: BookDraft['pictures']): BookMedia | null {
  const a = n.attrs as Partial<MediaViewAttrs> | undefined;
  if (a?.kind !== 'image' || typeof a.ref !== 'string' || !BLOB_ID.test(a.ref)) return null;
  pictures[a.ref] = a.src ? { src: a.src, full: null, w: a.w ?? 0, h: a.h ?? 0, animated: a.animated ?? false } : null;
  const caption = typeof a.caption === 'string' && a.caption.trim() ? a.caption.trim() : null;
  return {
    type: 'media',
    attrs: { kind: 'image', ref: a.ref, size: a.size ?? 'm', align: a.align ?? 'left', caption },
  };
}

/** The editor's document as a book keeps it, and the pictures it shows. */
export function bookFromEditor(json: PmNode): BookDraft {
  const pictures: BookDraft['pictures'] = {};
  const content: BookRootBlock[] = [];
  for (const n of json.content ?? []) {
    const b = n.type === 'media' ? mediaFrom(n, pictures) : block(n);
    if (b) content.push(b);
  }
  if (!content.length) content.push({ type: 'paragraph', attrs: { align: null, leading: null }, content: [] });
  return { doc: { v: 1, dialect: 'book', content }, pictures };
}

const inlineTo = (xs: BookInline[]): PmNode[] =>
  xs.map((x): PmNode =>
    x.type === 'hardBreak'
      ? { type: 'hardBreak' }
      : {
          type: 'text',
          text: x.text,
          marks: x.marks.map(m => ('attrs' in m ? { type: m.type, attrs: { ...m.attrs } } : { type: m.type })),
        },
  );

function blockTo(b: BookBlock): PmNode {
  switch (b.type) {
    case 'paragraph':
    case 'heading':
      return { type: b.type, attrs: { ...b.attrs }, content: inlineTo(b.content) };
    case 'horizontalRule':
      return { type: 'horizontalRule' };
    case 'blockquote':
      return { type: 'blockquote', content: b.content.map(blockTo) };
    default:
      return {
        type: b.type,
        ...(b.type === 'orderedList' && { attrs: { ...b.attrs } }),
        content: b.content.map(i => ({ type: 'listItem', content: i.content.map(blockTo) })),
      };
  }
}

/** A book's document as the editor takes it: each picture with its address and size (none: shown as gone). */
export function bookToEditor(draft: BookDraft): PmNode {
  const content = draft.doc.content.map((b): PmNode => {
    if (b.type !== 'media') return blockTo(b);
    const p = draft.pictures[b.attrs.ref];
    const attrs = {
      ...b.attrs,
      gif: null,
      src: p?.src ?? null,
      w: p?.w ?? 0,
      h: p?.h ?? 0,
      animated: p?.animated ?? false,
    } satisfies MediaViewAttrs;
    return { type: 'media', attrs };
  });
  return { type: 'doc', content };
}
