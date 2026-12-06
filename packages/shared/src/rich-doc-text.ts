// What is read of a Texte riche document (openspec: add-richtext-app, design decisions 3 to 6), the same on both sides:
// its text (each block on its line, its mentions where they are: the message's `text` and `data.mentions`), its
// characters (the 10 000), its shown title (the card, a reply's quote), its media, what the server refuses besides its
// shape (checkDoc), and a custom emoji renamed in it. Pure (rich-doc.test.ts).
import { renameEmojiIn } from './emoji-rename.js';
import { SPECIAL_MENTIONS, type MentionClaim, type SpecialMention } from './mentions.js';
import {
  RICH_DOC_LIMITS,
  type DocBlock,
  type DocCellBlock,
  type DocInline,
  type DocMedia,
  type DocMediaAttrs,
  type DocRootBlock,
  type DocTable,
  type DocText,
  type RichDoc,
} from './rich-doc.js';
import { tableGrid, TOO_MANY_TABLES } from './rich-doc-table.js';

const L = RICH_DOC_LIMITS;
type Node = DocRootBlock | DocInline | { type: string; content?: unknown[] };

/** The characters of a string as the counter counts them (code points: an emoji is one). */
export const charCount = (s: string) => {
  let n = 0;
  for (const _ of s) n++;
  return n;
};

const isSpecial = (id: string): id is SpecialMention => (SPECIAL_MENTIONS as readonly string[]).includes(id);

/** The document's text: its title, then each block on its line (a list's items, a quote's lines, a code block's,
 *  a caption), « @ » and the name of each mention, a line break where the author put one; and its mentions as claims
 *  at their place (checkMentions reads them back from this text). */
export function docText(doc: RichDoc): { text: string; claims: MentionClaim[] } {
  let text = doc.title.trim();
  const claims: MentionClaim[] = [];
  const line = () => {
    if (text) text += '\n';
  };
  const inline = (xs: readonly DocInline[]) => {
    for (const x of xs)
      if (x.type === 'text') text += x.text;
      else if (x.type === 'hardBreak') text += '\n';
      else {
        const at = text.length;
        claims.push(isSpecial(x.attrs.id) ? { special: x.attrs.id, at } : { id: x.attrs.id, at });
        text += `@${x.attrs.label}`;
      }
  };
  const blocks = (xs: readonly (DocRootBlock | DocCellBlock)[]) => {
    for (const b of xs)
      switch (b.type) {
        case 'paragraph':
        case 'heading':
        case 'codeBlock':
          line();
          inline(b.content);
          break;
        case 'media':
          if (b.attrs.caption) {
            line();
            text += b.attrs.caption;
          }
          break;
        case 'horizontalRule':
          break;
        case 'table':
          for (const row of b.content) for (const cell of row.content) blocks(cell.content);
          break;
        default:
          for (const c of b.content) blocks(c.type === 'listItem' || c.type === 'taskItem' ? c.content : [c]);
      }
  };
  blocks(doc.content);
  return { text, claims };
}

/** Every node of the document, depth first, with its depth (1: a block of the document). */
function* walk(xs: readonly Node[], depth = 1): Generator<[Node, number]> {
  for (const x of xs) {
    yield [x, depth];
    if ('content' in x && Array.isArray(x.content)) yield* walk(x.content as Node[], depth + 1);
  }
}

/** Its characters: the text, each mention's « @Nom », the captions — not the title, nor the line breaks, nor the
 *  media. */
export function docChars(doc: RichDoc): number {
  let n = 0;
  for (const [x] of walk(doc.content))
    if (x.type === 'text') n += charCount((x as DocText).text);
    else if (x.type === 'mention') n += 1 + charCount((x as Extract<DocInline, { type: 'mention' }>).attrs.label);
    else if (x.type === 'media') n += charCount((x as { attrs: DocMediaAttrs }).attrs.caption ?? '');
  return n;
}

/** Its tables. */
export const docTables = (doc: RichDoc): DocTable[] => doc.content.filter(b => b.type === 'table');
/** Its media, in their order (those of its tables' cells too). */
export const docMedia = (doc: RichDoc): DocMediaAttrs[] =>
  doc.content.flatMap(b =>
    b.type === 'media'
      ? [b.attrs]
      : b.type === 'table'
        ? b.content.flatMap(r => r.content.flatMap(c => c.content.flatMap(x => (x.type === 'media' ? [x.attrs] : []))))
        : [],
  );

/** Its links' addresses, each once, in their order (the Propositions' CSV). */
export function docLinks(doc: RichDoc): string[] {
  const hrefs = new Set<string>();
  for (const [x] of walk(doc.content))
    if (x.type === 'text') for (const m of (x as DocText).marks) if (m.type === 'link') hrefs.add(m.attrs.href);
  return [...hrefs];
}

/** The card's first lines: the first blocks holding text — a table too, its real beginning (no media, no separator),
 *  `max` at most. */
export function cardBlocks(doc: RichDoc, max = 4): DocRootBlock[] {
  const out: DocRootBlock[] = [];
  for (const b of doc.content) {
    if (out.length >= max) break;
    if (b.type !== 'media' && b.type !== 'horizontalRule') out.push(b);
  }
  return out;
}

/** Its mentions' count. */
const mentionCount = (doc: RichDoc) => [...walk(doc.content)].filter(([x]) => x.type === 'mention').length;

const ELLIPSIS = '…';
/** The title shown (the chat's card, a reply's quote, the message's text in a view): its title, else its first line
 *  of text, `max` characters at most; « Document sans titre » when it has neither (only media). */
export function docTitle(doc: RichDoc, max: number = L.title): string {
  const { text } = docText({ ...doc, title: '' });
  const first = doc.title.trim() || (text.split('\n').find(l => l.trim()) ?? '').trim();
  if (!first) return 'Document sans titre';
  return [...first].length > max ? [...first].slice(0, max - 1).join('') + ELLIPSIS : first;
}

/** « 1 724 caractères · 2 images, 1 GIF » : what the card and the preview say of it. */
export function docSummary(doc: RichDoc): string {
  const n = docChars(doc);
  const parts = [`${n.toLocaleString('fr-FR')} caractère${n > 1 ? 's' : ''}`];
  const count = (k: DocMediaAttrs['kind']) => docMedia(doc).filter(m => m.kind === k).length;
  const pics = [
    [count('image'), 'image', 'images'],
    [count('gif'), 'GIF', 'GIF'],
    [count('sticker'), 'sticker', 'stickers'],
  ] as const;
  const said = pics.filter(([c]) => c > 0).map(([c, one, more]) => `${c} ${c > 1 ? more : one}`);
  if (said.length) parts.push(said.join(', '));
  const tables = docTables(doc).length;
  if (tables) parts.push(`${tables} tableau${tables > 1 ? 'x' : ''}`);
  return parts.join(' · ');
}

const ALLOWED = /^https?:$/;
/** A link's address the document accepts: http or https only. */
export function linkAllowed(href: string): boolean {
  try {
    return ALLOWED.test(new URL(href).protocol);
  } catch {
    return false;
  }
}

/** What the server refuses in a document whose shape is right (the schema, rich-doc.ts): said in French, or null.
 *  Empty (no text, no media), over the characters, the media, the mentions, the nesting, the nodes; a link that is not
 *  http(s); a media whose kind and reference disagree. */
export function checkDoc(doc: RichDoc): string | null {
  let nodes = 0;
  for (const [x, depth] of walk(doc.content)) {
    nodes++;
    if (nodes > L.nodes) return 'Ce document est trop long.';
    // a list (depth n), its item (n + 1), the item's paragraph (n + 2), its text (n + 3): six levels of lists
    if (depth > 2 * L.depth + 2) return `Trop de niveaux de listes ou de citations (${L.depth} au plus).`;
    if (x.type === 'text' && (x as DocText).marks.some(m => m.type === 'link' && !linkAllowed(m.attrs.href)))
      return 'Lien refusé : seules les adresses http et https sont permises.';
    if (x.type === 'media') {
      const m = (x as { attrs: DocMediaAttrs }).attrs;
      if ((m.kind === 'gif') !== (m.gif !== null) || (m.kind === 'gif') === (m.ref !== null))
        return 'Une image du document est invalide.';
    }
  }
  const tables = docTables(doc);
  if (tables.length > L.tables) return TOO_MANY_TABLES;
  for (const t of tables) {
    const grid = tableGrid(t);
    if ('error' in grid) return grid.error;
  }
  const chars = docChars(doc);
  if (!chars && !docMedia(doc).length) return 'Le document est vide.';
  if (chars > L.chars)
    return `Le texte dépasse ${L.chars.toLocaleString('fr-FR')} caractères : raccourcis-le pour l'envoyer.`;
  if (docMedia(doc).length > L.media) return `${L.media} images au plus dans un document.`;
  if (mentionCount(doc) > L.mentions) return `${L.mentions} mentions au plus dans un document.`;
  return null;
}

/** `:from:` written `:to:` in the document's text (not in code: shown as typed), and in its title and captions. Null:
 *  nothing to rewrite. */
export function renameEmojiInDoc(doc: RichDoc, from: string, to: string): RichDoc | null {
  let changed = false;
  const re = (s: string) => {
    const r = renameEmojiIn(s, from, to, []);
    if (!r) return s;
    changed = true;
    return r.text;
  };
  const inline = (xs: DocInline[]): DocInline[] =>
    xs.map(x => (x.type === 'text' && !x.marks.some(m => m.type === 'code') ? { ...x, text: re(x.text) } : x));
  const block = (b: DocBlock): DocBlock => {
    switch (b.type) {
      case 'paragraph':
        return { ...b, content: inline(b.content) };
      case 'heading':
        return { ...b, content: inline(b.content) };
      case 'blockquote':
        return { ...b, content: b.content.map(block) };
      case 'bulletList':
      case 'orderedList':
        return { ...b, content: b.content.map(i => ({ ...i, content: i.content.map(block) })) } as DocBlock;
      case 'taskList':
        return { ...b, content: b.content.map(i => ({ ...i, content: i.content.map(block) })) };
      default:
        return b;
    }
  };
  const cellBlock = (b: DocCellBlock): DocCellBlock =>
    b.type === 'media'
      ? b.attrs.caption
        ? { ...b, attrs: { ...b.attrs, caption: re(b.attrs.caption) } }
        : b
      : { ...b, content: inline(b.content) };
  const content = doc.content.map((b): DocRootBlock =>
    b.type === 'media'
      ? (cellBlock(b) as DocMedia)
      : b.type === 'table'
        ? {
            ...b,
            content: b.content.map(r => ({
              ...r,
              content: r.content.map(c => ({ ...c, content: c.content.map(cellBlock) })),
            })),
          }
        : block(b),
  );
  const title = re(doc.title);
  return changed ? { ...doc, title, content } : null;
}
