// The editor's own nodes (openspec: add-richtext-app, design decisions 2 and 4): the document (blocks, media and
// tables, at its root only; a media in a table's cell too), a media block (an image, a GIF, a sticker: its picture, size, alignment and caption; its
// bar while selected: MediaView), a room's emoji in the text (its picture, kept as `:name:`), a mention (`@Nom`, an
// atom: erased whole). Their HTML is the clipboard's (a copy within the editor keeps them); a picture pasted from a
// page is not one of them (never fetched).
import { mergeAttributes, Node, type Editor } from '@tiptap/core';
import { NodeSelection } from '@tiptap/pm/state';
import { ReactNodeViewRenderer } from '@tiptap/react';
import { EmojiView } from './EmojiView';
import { MediaView } from './MediaView';

/** The document: its blocks, media and (when the editor has them) tables. */
export const docNode = (tables: boolean) =>
  Node.create({ name: 'doc', topNode: true, content: tables ? '(block | media | rtTable)+' : '(block | media)+' });
export const DocNode = docNode(true);

const data = (name: string, read: (v: string) => unknown = v => v, write: (v: unknown) => string = String) => ({
  default: null,
  parseHTML: (el: HTMLElement) => {
    const v = el.getAttribute(`data-${name}`);
    return v === null ? null : read(v);
  },
  renderHTML: (attrs: Record<string, unknown>) => (attrs[name] == null ? {} : { [`data-${name}`]: write(attrs[name]) }),
});
const json = (v: string) => {
  try {
    return JSON.parse(v) as unknown;
  } catch {
    return null;
  }
};

/** Moves the media selected one block up (-1) or down (1): Alt+↑ / Alt+↓. */
function moveMedia(editor: Editor, dir: -1 | 1) {
  const { state } = editor,
    sel = state.selection;
  if (!(sel instanceof NodeSelection) || sel.node.type.name !== 'media' || sel.$from.depth !== 0) return false;
  const i = sel.$from.index(0),
    j = i + dir;
  if (j < 0 || j >= state.doc.childCount) return true;
  const other = state.doc.child(j),
    node = sel.node,
    tr = state.tr;
  if (dir < 0) {
    const start = sel.from - other.nodeSize;
    tr.replaceWith(start, sel.to, [node, other]).setSelection(NodeSelection.create(tr.doc, start));
  } else {
    tr.replaceWith(sel.from, sel.to + other.nodeSize, [other, node]);
    tr.setSelection(NodeSelection.create(tr.doc, sel.from + other.nodeSize));
  }
  editor.view.dispatch(tr.scrollIntoView());
  return true;
}

export const MediaNode = Node.create({
  name: 'media',
  group: 'media',
  atom: true,
  draggable: true,
  selectable: true,
  addAttributes: () => ({
    kind: data('kind'),
    ref: data('ref'),
    gif: data('gif', json, v => JSON.stringify(v)),
    size: data('size'),
    align: data('align'),
    caption: data('caption'),
    src: data('src'),
    w: data('w', Number),
    h: data('h', Number),
    animated: data('animated', v => v === 'true'),
    /** An upload in progress: its token (the node found again when the server answers). */
    upload: { default: null, rendered: false },
    /** « Modifier dans Dessin »: the slot its drawing comes back to (draw.ts; never kept in the draft). */
    slot: { default: null, rendered: false },
  }),
  parseHTML: () => [{ tag: 'figure[data-rt-media]' }],
  renderHTML: ({ HTMLAttributes }) => ['figure', mergeAttributes({ 'data-rt-media': '' }, HTMLAttributes)],
  addNodeView: () => ReactNodeViewRenderer(MediaView),
  addKeyboardShortcuts() {
    return { 'Alt-ArrowUp': () => moveMedia(this.editor, -1), 'Alt-ArrowDown': () => moveMedia(this.editor, 1) };
  },
});

export const EmojiNode = Node.create({
  name: 'emoji',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: false,
  addAttributes: () => ({ name: data('emoji') }),
  parseHTML: () => [{ tag: 'span[data-emoji]' }],
  renderHTML: ({ node }) => ['span', { 'data-emoji': String(node.attrs.name) }, `:${String(node.attrs.name)}:`],
  renderText: ({ node }) => `:${String(node.attrs.name)}:`,
  addNodeView: () => ReactNodeViewRenderer(EmojiView, { as: 'span' }),
});

export const MentionNode = Node.create({
  name: 'mention',
  group: 'inline',
  inline: true,
  atom: true,
  selectable: false,
  addAttributes: () => ({ id: data('id'), label: data('label') }),
  parseHTML: () => [{ tag: 'span[data-mention]' }],
  renderHTML: ({ node }) => [
    'span',
    {
      'data-mention': '',
      'data-id': String(node.attrs.id),
      'data-label': String(node.attrs.label),
      class: 'rt-mention',
    },
    `@${String(node.attrs.label)}`,
  ],
  renderText: ({ node }) => `@${String(node.attrs.label)}`,
});
