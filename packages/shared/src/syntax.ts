// The writing syntax both sides share, written once: a custom emoji's name and its `:name:` code, the special words
// of the mentions, and a Texte riche document's inlines mapped — a book's document's too (its dialect). A subpath of
// the package (`@slopesque/shared/syntax`), import-free at run time like the other pure helpers.
import { SPECIAL_MENTIONS, type SpecialMention } from './mentions.js';
import type { DocBlock, DocCellBlock, DocInline, DocRootBlock, RichDoc } from './rich-doc.js';
import type { BookBlock, BookDoc, BookInline, BookRootBlock } from './rich-doc-book.js';

const NAME = '[a-z0-9_]{2,24}';
/** A custom emoji's name: 2 to 24 lower-case letters without accents, digits or `_`. */
export const EMOJI_NAME = new RegExp(`^${NAME}$`);
/** A text that is one `:name:` code, the name captured. */
export const EMOJI_CODE = new RegExp(`^:(${NAME}):$`);
/** Every `:name:` code of a text, the name captured (a new global expression each time: it keeps a state). */
export const emojiCodes = () => new RegExp(`:(${NAME}):`, 'g');

/** Whether a mention's id is one of the special words (« @everyone », « @activity ») rather than a member's. */
export const isSpecialMention = (id: string): id is SpecialMention =>
  (SPECIAL_MENTIONS as readonly string[]).includes(id);

/** The document with each run of inlines (a paragraph's or a heading's, in a cell too) replaced by `inline(run)`, and
 *  each media caption by `caption(text)` when given; in the document's order. The blocks are exhaustive: a new kind
 *  of block does not compile until it is handled here. A code block's text and the title are left as they are. */
export function mapDocInlines(
  doc: RichDoc,
  inline: (xs: DocInline[]) => DocInline[],
  caption: (text: string) => string = s => s,
): RichDoc {
  const block = (b: DocBlock): DocBlock => {
    switch (b.type) {
      case 'paragraph':
      case 'heading':
        return { ...b, content: inline(b.content) };
      case 'blockquote':
        return { ...b, content: b.content.map(block) };
      case 'bulletList':
      case 'orderedList':
        return { ...b, content: b.content.map(i => ({ ...i, content: i.content.map(block) })) } as DocBlock;
      case 'taskList':
        return { ...b, content: b.content.map(i => ({ ...i, content: i.content.map(block) })) };
      case 'codeBlock':
      case 'horizontalRule':
        return b;
    }
  };
  const cell = (b: DocCellBlock): DocCellBlock =>
    b.type === 'media'
      ? b.attrs.caption
        ? { ...b, attrs: { ...b.attrs, caption: caption(b.attrs.caption) } }
        : b
      : { ...b, content: inline(b.content) };
  const root = (b: DocRootBlock): DocRootBlock => {
    switch (b.type) {
      case 'media':
        return cell(b) as DocRootBlock;
      case 'table':
        return {
          ...b,
          content: b.content.map(r => ({
            ...r,
            content: r.content.map(c => ({ ...c, content: c.content.map(cell) })),
          })),
        } as DocRootBlock;
      default:
        return block(b);
    }
  };
  return { ...doc, content: doc.content.map(root) };
}

/** A book's document with each run of inlines (a paragraph's, a heading's) replaced by `inline(run)`, and each
 *  picture's caption by `caption(text)` when given; in the document's order, every kind of block handled. */
export function mapBookInlines(
  doc: BookDoc,
  inline: (xs: BookInline[]) => BookInline[],
  caption: (text: string) => string = s => s,
): BookDoc {
  const block = (b: BookBlock): BookBlock => {
    switch (b.type) {
      case 'paragraph':
      case 'heading':
        return { ...b, content: inline(b.content) };
      case 'blockquote':
        return { ...b, content: b.content.map(block) };
      case 'bulletList':
      case 'orderedList':
        return { ...b, content: b.content.map(i => ({ ...i, content: i.content.map(block) })) } as BookBlock;
      case 'horizontalRule':
        return b;
    }
  };
  const root = (b: BookRootBlock): BookRootBlock =>
    b.type !== 'media'
      ? block(b)
      : b.attrs.caption
        ? { ...b, attrs: { ...b.attrs, caption: caption(b.attrs.caption) } }
        : b;
  return { ...doc, content: doc.content.map(root) };
}
