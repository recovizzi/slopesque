// The editor's JSON (Tiptap, ProseMirror's shape) to the document the server keeps, and back (openspec:
// add-richtext-app, design decision 2). To the document: only the allowed nodes, marks and attributes, every field
// written (`content: []`, `marks: []`), a bundled font's run (its `font` mark), a room's emoji (an `emoji` node) as its
// text `:name:`, a code block's text without marks, a media's picture taken apart (the draft's `pictures`). Back: the
// room's `:name:` of a text as emoji nodes, each media with its picture's address and size (for the editor's view); a
// table's rows and cells (their spans and alignments, their lines or their media), a line's alignment, Tiptap's column
// widths left out. The book's dialect: convert-book.ts. Pure (convert.test.ts).
import { FONT_KEYS, RICH_DOC_LIMITS, type DocSimpleMark, type FontKey } from '@slopesque/shared';
import { emojiCodes } from '@slopesque/shared/syntax';
import type {
  DocAlign,
  DocBlock,
  DocCellBlock,
  DocMedia,
  DocTable,
  DocTableCell,
  DocVAlign,
  DocInline,
  DocListItem,
  DocMark,
  DocMediaAttrs,
  DocRootBlock,
  DocTaskItem,
  DocText,
} from '@slopesque/shared';
import { ALIGNS as ALIGN_CHOICES, VALIGNS as VALIGN_LIST, type Draft } from './model';

/** A node of the editor's JSON. */
export interface PmNode {
  type: string;
  attrs?: Record<string, unknown>;
  content?: PmNode[];
  text?: string;
  marks?: { type: string; attrs?: Record<string, unknown> }[];
}
/** What the editor's media node holds besides the document's attributes: its picture, to show it. */
export interface MediaViewAttrs extends DocMediaAttrs {
  src: string | null;
  w: number;
  h: number;
  animated: boolean;
}

const SIMPLE = new Set<string>(['bold', 'italic', 'underline', 'strike', 'code'] satisfies DocSimpleMark[]);
const FONTS = new Set<string>(FONT_KEYS);
function marksOf(n: PmNode): DocMark[] {
  const out: DocMark[] = [];
  for (const m of n.marks ?? [])
    if (SIMPLE.has(m.type)) out.push({ type: m.type as DocSimpleMark });
    else if (m.type === 'link' && typeof m.attrs?.href === 'string')
      out.push({ type: 'link', attrs: { href: m.attrs.href } });
    else if (m.type === 'font' && typeof m.attrs?.key === 'string' && FONTS.has(m.attrs.key))
      out.push({ type: 'font', attrs: { key: m.attrs.key as FontKey } });
  return out;
}
/** Two runs' marks are the same (their neighbours joined). */
export const sameMarks = (a: readonly object[], b: readonly object[]) => JSON.stringify(a) === JSON.stringify(b);

/** A line's inline nodes: texts (their neighbours of the same marks joined), breaks, mentions, emoji as `:name:`. */
function inline(xs: PmNode[] = []): DocInline[] {
  const out: DocInline[] = [];
  const push = (text: string, marks: DocMark[]) => {
    if (!text) return;
    const last = out.at(-1);
    if (last?.type === 'text' && sameMarks(last.marks, marks)) last.text += text;
    else out.push({ type: 'text', text, marks });
  };
  for (const x of xs)
    if (x.type === 'text') push(x.text ?? '', marksOf(x));
    else if (x.type === 'emoji' && typeof x.attrs?.name === 'string') push(`:${x.attrs.name}:`, []);
    else if (x.type === 'hardBreak') out.push({ type: 'hardBreak' });
    else if (x.type === 'mention' && typeof x.attrs?.id === 'string')
      out.push({ type: 'mention', attrs: { id: x.attrs.id, label: String(x.attrs.label ?? '') } });
  return out;
}

/** A line's alignment (null: left, the default; a value it doesn't know: left too). */
const lineAlign = (n: PmNode): DocAlign | null =>
  n.attrs?.align === 'center' || n.attrs?.align === 'right' ? n.attrs.align : null;

const items = (xs: PmNode[] = []): PmNode[] => xs.filter(x => x.type === 'listItem' || x.type === 'taskItem');

function block(n: PmNode): DocBlock | null {
  switch (n.type) {
    case 'paragraph':
      return { type: 'paragraph', attrs: { align: lineAlign(n) }, content: inline(n.content) };
    case 'heading':
      return {
        type: 'heading',
        attrs: { level: n.attrs?.level === 1 ? 1 : 2, align: lineAlign(n) },
        content: inline(n.content),
      };
    case 'blockquote':
      return { type: 'blockquote', content: blocks(n.content) };
    case 'bulletList':
      return { type: 'bulletList', content: items(n.content).map(listItem) };
    case 'orderedList': {
      const start = Number(n.attrs?.start ?? 1);
      const content = items(n.content).map(listItem);
      return { type: 'orderedList', attrs: { start: Number.isInteger(start) && start > 0 ? start : 1 }, content };
    }
    case 'taskList':
      return { type: 'taskList', content: items(n.content).map(taskItem) };
    case 'codeBlock': {
      const text = (n.content ?? []).map(x => x.text ?? '').join('');
      return { type: 'codeBlock', content: text ? [{ type: 'text', text, marks: [] }] : [] };
    }
    case 'horizontalRule':
      return { type: 'horizontalRule' };
    default:
      return null;
  }
}
const blocks = (xs: PmNode[] = []): DocBlock[] => xs.map(block).filter((b): b is DocBlock => b !== null);
const listItem = (n: PmNode): DocListItem => ({ type: 'listItem', content: blocks(n.content) });
const taskItem = (n: PmNode): DocTaskItem => ({
  type: 'taskItem',
  attrs: { checked: n.attrs?.checked === true },
  content: blocks(n.content),
});

/** A media node as the document keeps it (its picture put apart in `pictures`), or null without a kind. */
function mediaFrom(n: PmNode, pictures: Draft['pictures']): DocMedia | null {
  const a = n.attrs as Partial<MediaViewAttrs> | undefined;
  if (!a?.kind) return null;
  const caption = typeof a.caption === 'string' && a.caption.trim() ? a.caption.trim() : null;
  if (a.ref)
    pictures[a.ref] = a.src
      ? { src: a.src, full: null, w: a.w ?? 0, h: a.h ?? 0, animated: a.animated ?? false }
      : null;
  return {
    type: 'media',
    attrs: {
      kind: a.kind,
      ref: a.ref ?? null,
      gif: a.gif ?? null,
      size: a.size ?? 'm',
      align: a.align ?? 'left',
      caption: a.kind === 'sticker' ? null : caption,
    },
  };
}

const ALIGNS = new Set<string>(ALIGN_CHOICES.map(a => a.value)),
  VALIGNS = new Set<string>(VALIGN_LIST);
const span = (v: unknown, max: number) =>
  typeof v === 'number' && Number.isInteger(v) ? Math.min(Math.max(v, 1), max) : 1;
/** A table: its rows and cells (their spans and alignment; their lines, or their media alone). */
function tableFrom(n: PmNode, pictures: Draft['pictures']): DocTable {
  const cell = (c: PmNode): DocTableCell => {
    const media = (c.content ?? []).find(x => x.type === 'media');
    const m = media && mediaFrom(media, pictures);
    const content: DocCellBlock[] = m
      ? [m]
      : (c.content ?? [])
          .filter(x => x.type === 'paragraph')
          .map(x => ({ type: 'paragraph' as const, content: inline(x.content) }));
    const align = c.attrs?.align,
      valign = c.attrs?.valign;
    return {
      type: c.type === 'tableHeader' ? 'tableHeader' : 'tableCell',
      attrs: {
        colspan: span(c.attrs?.colspan, RICH_DOC_LIMITS.tableCols),
        rowspan: span(c.attrs?.rowspan, RICH_DOC_LIMITS.tableRows),
        align: typeof align === 'string' && ALIGNS.has(align) ? (align as DocTableCell['attrs']['align']) : null,
        valign: typeof valign === 'string' && VALIGNS.has(valign) ? (valign as DocVAlign) : null,
      },
      content: content.length ? content : [{ type: 'paragraph', content: [] }],
    };
  };
  return {
    type: 'table',
    content: (n.content ?? [])
      .filter(r => r.type === 'tableRow')
      .map(r => ({
        type: 'tableRow' as const,
        content: (r.content ?? []).filter(c => c.type === 'tableCell' || c.type === 'tableHeader').map(cell),
      })),
  };
}

/** An image still uploading (its `upload` token) anywhere in the editor's document, a table's cells included. */
export const uploadingIn = (n: PmNode): boolean =>
  (n.type === 'media' && !!n.attrs?.upload) || (n.content ?? []).some(uploadingIn);

/** The editor's document (and the title written above it) as the server keeps it, and the pictures it shows. */
export function fromEditor(json: PmNode, title: string): Draft {
  const pictures: Draft['pictures'] = {};
  const content: DocRootBlock[] = [];
  for (const n of json.content ?? []) {
    const b = n.type === 'media' ? mediaFrom(n, pictures) : n.type === 'table' ? tableFrom(n, pictures) : block(n);
    if (b) content.push(b);
  }
  if (!content.length) content.push({ type: 'paragraph', attrs: { align: null }, content: [] });
  return { doc: { v: 1, title: title.trim(), content }, pictures };
}

const CUSTOM = emojiCodes();
/** A text's room emoji (`:name:` of a name in `custom`) as emoji nodes; not in code. */
function textToEditor(t: DocText, custom: ReadonlySet<string>): PmNode[] {
  const marks = t.marks.length ? { marks: t.marks.map(m => ({ ...m })) } : {};
  if (t.marks.some(m => m.type === 'code')) return [{ type: 'text', text: t.text, ...marks }];
  const out: PmNode[] = [];
  let at = 0;
  for (const m of t.text.matchAll(CUSTOM)) {
    if (!custom.has(m[1]!)) continue;
    if (m.index > at) out.push({ type: 'text', text: t.text.slice(at, m.index), ...marks });
    out.push({ type: 'emoji', attrs: { name: m[1] } });
    at = m.index + m[0].length;
  }
  if (at < t.text.length) out.push({ type: 'text', text: t.text.slice(at), ...marks });
  return out;
}
function inlineToEditor(xs: DocInline[], custom: ReadonlySet<string>): PmNode[] {
  return xs.flatMap(x => (x.type === 'text' ? textToEditor(x, custom) : [{ ...x } as PmNode]));
}
function blockToEditor(b: DocBlock, custom: ReadonlySet<string>): PmNode {
  switch (b.type) {
    case 'paragraph':
    case 'heading':
      return { ...b, content: inlineToEditor(b.content, custom) } as PmNode;
    case 'codeBlock':
      return { type: 'codeBlock', attrs: { language: null }, content: b.content.map(t => ({ ...t, marks: [] })) };
    case 'horizontalRule':
      return { type: 'horizontalRule' };
    case 'blockquote':
      return { type: 'blockquote', content: b.content.map(x => blockToEditor(x, custom)) };
    default:
      return {
        ...b,
        content: b.content.map(i => ({ ...i, content: i.content.map(x => blockToEditor(x, custom)) })),
      } as PmNode;
  }
}

/** A media as the editor shows it: its attributes and its picture (from `pictures`; a GIF from its link). */
function mediaToEditor(m: DocMedia, pictures: Draft['pictures']): PmNode {
  const a = m.attrs,
    p = a.ref ? pictures[a.ref] : null;
  const pic = a.gif
    ? { src: a.gif.url, w: a.gif.w, h: a.gif.h, animated: true }
    : { src: p?.src ?? null, w: p?.w ?? 0, h: p?.h ?? 0, animated: p?.animated ?? false };
  return { type: 'media', attrs: { ...a, ...pic } satisfies MediaViewAttrs };
}

/** The document as the editor takes it: its room emoji (`custom`: the room's names) as nodes, each media with its
 *  picture (from `pictures`; a GIF from its link; none: shown as gone), its tables with their cells. */
export function toEditor(draft: Draft, custom: ReadonlySet<string>): PmNode {
  const content = draft.doc.content.map((b): PmNode => {
    if (b.type === 'media') return mediaToEditor(b, draft.pictures);
    if (b.type !== 'table') return blockToEditor(b, custom);
    return {
      type: 'table',
      content: b.content.map(r => ({
        type: 'tableRow',
        content: r.content.map(c => ({
          type: c.type,
          attrs: { ...c.attrs, colwidth: null },
          content: c.content.map(x =>
            x.type === 'media'
              ? mediaToEditor(x, draft.pictures)
              : { type: 'paragraph', content: inlineToEditor(x.content, custom) },
          ),
        })),
      })),
    };
  });
  return { type: 'doc', content };
}
