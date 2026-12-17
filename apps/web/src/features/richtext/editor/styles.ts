// The editor's fonts and a book's styles (openspec: add-book-app, T-161b, F-072): the chat's `font` mark (a bundled
// font, `.rt-font`); in a book, Tiptap's text style (`TextStyle`, of its TextStyleKit) carrying the run's colour, font
// (a bundled one or one of the book) and size in points, the highlight (`<mark>`), and a line's spacing. Each value is
// written in a `data-*` attribute next to its style and read back from it only: a copy inside the editor keeps it,
// a page pasted from elsewhere brings none of its own styles (F-078). The size multiplies the book's point
// (`--book-pt`) and the fitting's scale (`--book-scale`), set on the document by its look (view/book-look.ts).
import { Extension, Mark, mergeAttributes, type Editor } from '@tiptap/core';
import { TextStyle } from '@tiptap/extension-text-style';
import { FONT_KEYS, fontRef, type FontKey, type FontRef } from '@slopesque/shared';
import { bundledFamily, familyOf } from '../fonts';
import { sizeCss } from '../view/book-look';
import { LineSize } from './line-size';

type Attrs = Record<string, unknown>;

/** An attribute kept in `data-<name>` (and shown by `style`), read from there only; `attr`: its name in the node's
 *  attributes, when not `name`. */
function kept<T>(
  name: string,
  read: (v: string) => T | null,
  write: (v: T) => string,
  style: (v: T) => string,
  attr = name,
) {
  return {
    default: null,
    parseHTML: (el: HTMLElement) => {
      const v = el.getAttribute(`data-${name}`);
      return v === null ? null : read(v);
    },
    renderHTML: (attrs: Attrs) => {
      const v = attrs[attr] as T | null;
      return v == null ? {} : { [`data-${name}`]: write(v), style: style(v) };
    },
  };
}

const COLOUR = /^#[0-9a-f]{6}(?:[0-9a-f]{2})?$/;
const colour = (v: string) => (COLOUR.test(v) ? v : null);
const number = (v: string) => (Number.isFinite(Number(v)) && v.trim() ? Number(v) : null);
const isKey = (v: string): v is FontKey => (FONT_KEYS as readonly string[]).includes(v);
const ref = (v: string): FontRef | null => {
  try {
    const r = fontRef.safeParse(JSON.parse(v));
    return r.success ? r.data : null;
  } catch {
    return null;
  }
};

/** The chat's run in a bundled font. */
export const FontMark = Mark.create({
  name: 'font',
  addAttributes: () => ({
    key: kept(
      'font',
      v => (isKey(v) ? v : null),
      String,
      (k: FontKey) => `font-family: ${bundledFamily(k)}`,
      'key',
    ),
  }),
  parseHTML: () => [
    { tag: 'span[data-font]', getAttrs: el => (isKey(el.getAttribute('data-font') ?? '') ? null : false) },
  ],
  renderHTML: ({ HTMLAttributes }) => ['span', mergeAttributes({ class: 'rt-font' }, HTMLAttributes), 0],
});

/** A book's run: its colour, font and size, on Tiptap's text style. */
const BookRun = Extension.create({
  name: 'rtBookRun',
  addGlobalAttributes: () => [
    {
      types: ['textStyle'],
      attributes: {
        color: kept('color', colour, String, (c: string) => `color: ${c}`),
        font: kept(
          'font',
          ref,
          (f: FontRef) => JSON.stringify(f),
          (f: FontRef) => `font-family: ${familyOf(f)}`,
        ),
        size: kept('size', number, String, (s: number) => `font-size: ${sizeCss(s)}`),
      },
    },
  ],
});

/** A book's highlight. */
export const Highlight = Mark.create({
  name: 'highlight',
  addAttributes: () => ({ color: kept('color', colour, String, (c: string) => `background-color: ${c}`) }),
  parseHTML: () => [{ tag: 'mark[data-color]' }],
  renderHTML: ({ HTMLAttributes }) => ['mark', mergeAttributes({ class: 'rt-hl' }, HTMLAttributes), 0],
});

/** A book's line spacing, on its paragraphs and headings. */
const Leading = Extension.create({
  name: 'rtLeading',
  addGlobalAttributes: () => [
    {
      types: ['paragraph', 'heading'],
      attributes: { leading: kept('leading', number, String, (n: number) => `line-height: ${n}`) },
    },
  ],
});

/** The extensions of a book's styles (a line sized by its runs: line-size.ts). */
export const bookStyles = () => [TextStyle, BookRun, Highlight, Leading, LineSize];

/** The run style at the caret or of the selection (null parts: the document's own). */
export function runStyle(editor: Editor): { color: string | null; font: FontRef | null; size: number | null } {
  const a = editor.getAttributes('textStyle');
  const key = editor.getAttributes('font').key as FontKey | undefined;
  return {
    color: (a.color as string | null | undefined) ?? null,
    font: (a.font as FontRef | null | undefined) ?? (key ? { kind: 'builtin', key } : null),
    size: (a.size as number | null | undefined) ?? null,
  };
}

/** Sets (or, null, takes off) a part of the selection's run style: the chat's font mark, or a book's text style;
 *  the focus given back to the text unless `focus` is false (a colour picker being dragged keeps it). */
export function setRun(
  editor: Editor,
  part: 'color' | 'font' | 'size',
  value: string | number | FontRef | null,
  focus = true,
) {
  const chain = focus ? editor.chain().focus() : editor.chain();
  if (editor.schema.marks.font && part === 'font') {
    const key = value && typeof value === 'object' && value.kind === 'builtin' ? value.key : null;
    return (key ? chain.setMark('font', { key }) : chain.unsetMark('font')).run();
  }
  return chain
    .setMark('textStyle', { [part]: value })
    .removeEmptyTextStyle()
    .run();
}

/** Sets (or, null, takes off) the selection's highlight. */
export function setHighlight(editor: Editor, color: string | null, focus = true) {
  const chain = focus ? editor.chain().focus() : editor.chain();
  return (color ? chain.setMark('highlight', { color }) : chain.unsetMark('highlight')).run();
}

/** Sets the line spacing of the selection's lines (null: the document's); the focus given back to the text unless
 *  `focus` is false (a value being typed keeps it). */
export function setLeading(editor: Editor, leading: number | null, focus = true) {
  return (focus ? editor.chain().focus() : editor.chain())
    .command(({ tr, state }) => {
      const { from, to } = state.selection;
      state.doc.nodesBetween(from, to, (node, pos) => {
        const line = node.type.name === 'paragraph' || node.type.name === 'heading';
        if (line) tr.setNodeMarkup(pos, undefined, { ...node.attrs, leading });
        return !line;
      });
      return true;
    })
    .run();
}
