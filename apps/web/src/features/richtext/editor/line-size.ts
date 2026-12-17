// A book's line sized by its text (openspec: add-book-app, « Boîte d'écriture »): a paragraph or a heading whose every
// run says a size smaller than its own takes the smallest (`lineSizeCss`, view/book-look.ts), so its line box and its
// spacing follow its text — the same in the writing box as in its picture (BookDocView) —; a node decoration, nothing
// written in the document.
import { Extension } from '@tiptap/core';
import type { Node as PmNode } from '@tiptap/pm/model';
import { Plugin, PluginKey } from '@tiptap/pm/state';
import { Decoration, DecorationSet } from '@tiptap/pm/view';
import { lineSizeCss } from '../view/book-look';

const LINES = ['paragraph', 'heading'];

/** A text node's own size (points; null: the document's). */
function sizeOf(n: PmNode): number | null {
  const size: unknown = n.marks.find(m => m.type.name === 'textStyle')?.attrs.size;
  return typeof size === 'number' ? size : null;
}

/** The decorations of the lines whose runs all say their size. */
function lineSizes(doc: PmNode): DecorationSet {
  const out: Decoration[] = [];
  doc.descendants((node, pos) => {
    if (!LINES.includes(node.type.name)) return true;
    const sizes: (number | null)[] = [];
    node.forEach(c => void (c.isText && sizes.push(sizeOf(c))));
    const level: unknown = node.attrs.level;
    const size = lineSizeCss(sizes, level === 1 || level === 2 ? level : null);
    if (size !== null) out.push(Decoration.node(pos, pos + node.nodeSize, { style: `font-size: ${size}` }));
    return false;
  });
  return DecorationSet.create(doc, out);
}

const key = new PluginKey<DecorationSet>('rtLineSize');

export const LineSize = Extension.create({
  name: 'rtLineSize',
  addProseMirrorPlugins: () => [
    new Plugin<DecorationSet>({
      key,
      state: {
        init: (_, state) => lineSizes(state.doc),
        apply: (tr, old) => (tr.docChanged ? lineSizes(tr.doc) : old),
      },
      props: { decorations: state => key.getState(state) },
    }),
  ],
});
