// A document's mentions as the server keeps them (openspec: add-richtext-app, design decision 4): each member's mention
// written with his current name, each group's with its word; a mention of someone who is not a member of the room
// refuses the document. Pure.
import {
  SPECIAL_MENTIONS,
  type DocBlock,
  type DocCellBlock,
  type DocInline,
  type DocRootBlock,
  type RichDoc,
} from '@slopesque/shared';

export class Stranger extends Error {}

/** `doc` with every mention's label set (`names`: member id → current name); throws Stranger for a non-member. */
export function relabel(doc: RichDoc, names: ReadonlyMap<string, string>): RichDoc {
  const inline = (xs: DocInline[]): DocInline[] =>
    xs.map(x => {
      if (x.type !== 'mention') return x;
      const id = x.attrs.id;
      const label = (SPECIAL_MENTIONS as readonly string[]).includes(id) ? id : names.get(id);
      if (label === undefined) throw new Stranger(id);
      return { type: 'mention', attrs: { id, label } };
    });
  const block = (b: DocBlock): DocBlock => {
    switch (b.type) {
      case 'paragraph':
        return { ...b, content: inline(b.content) };
      case 'heading':
        return { ...b, content: inline(b.content) };
      case 'blockquote':
        return { ...b, content: b.content.map(block) };
      case 'bulletList':
        return { ...b, content: b.content.map(i => ({ ...i, content: i.content.map(block) })) };
      case 'orderedList':
        return { ...b, content: b.content.map(i => ({ ...i, content: i.content.map(block) })) };
      case 'taskList':
        return { ...b, content: b.content.map(i => ({ ...i, content: i.content.map(block) })) };
      default:
        return b;
    }
  };
  const root = (b: DocRootBlock): DocRootBlock => {
    if (b.type === 'media') return b;
    if (b.type !== 'table') return block(b);
    const cell = (x: DocCellBlock): DocCellBlock => (x.type === 'media' ? x : { ...x, content: inline(x.content) });
    return {
      ...b,
      content: b.content.map(r => ({ ...r, content: r.content.map(c => ({ ...c, content: c.content.map(cell) })) })),
    };
  };
  return { ...doc, content: doc.content.map(root) };
}
