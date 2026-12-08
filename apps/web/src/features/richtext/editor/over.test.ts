// @vitest-environment happy-dom
// The text marked past the limit (`.rt-over`) counts as the server counts (docChars, shared/rich-doc-text): for the same
// document, a limit at its count marks nothing, a limit one below marks something — text with an astral character, a
// mention, a room's emoji, a caption, a table's cells.
import { Editor } from '@tiptap/core';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import { StarterKit } from '@tiptap/starter-kit';
import { docChars, richDoc } from '@slopesque/shared';
import { afterEach, expect, test } from 'vitest';
import { toEditor } from '../convert';
import { overDecorations } from './extensions';
import { DocNode, EmojiNode, MediaNode, MentionNode } from './nodes';

const para = (...content: unknown[]) => ({ type: 'paragraph', attrs: { align: null }, content });
const text = (t: string) => ({ type: 'text', text: t, marks: [] });
const mention = { type: 'mention', attrs: { id: '0b7c6a1e-1111-4222-8333-944455566678', label: 'Léa' } };
const media = (caption: string | null) => ({
  type: 'media',
  attrs: { kind: 'image', ref: '0b7c6a1e-1111-4222-8333-944455566677', gif: null, size: 'm', align: 'left', caption },
});
const attrs = { align: null, valign: null, colspan: 1, rowspan: 1 };
const table = () => ({
  type: 'table',
  content: [
    {
      type: 'tableRow',
      content: [
        { type: 'tableCell', attrs, content: [{ type: 'paragraph', content: [text('Hugo')] }] },
        { type: 'tableCell', attrs, content: [{ type: 'paragraph', content: [text('Léa 😀')] }] },
      ],
    },
  ],
});

const DOCS: Record<string, unknown[]> = {
  'plain text': [para(text('Un tapis vert'))],
  'an astral character': [para(text('Gagné 😀 !'))],
  'a mention': [para(text('Salut '), mention, text(' !'))],
  'a room emoji': [para(text('Bravo '), { type: 'text', text: ':tada:', marks: [] })],
  'a caption': [media('Le tapis'), para(text('Photo'))],
  'a table': [para(text('Avant')), table()],
};

let editor: Editor | null = null;
afterEach(() => editor?.destroy());

for (const [name, content] of Object.entries(DOCS)) {
  test(`the limit is the server's count: ${name}`, () => {
    const doc = richDoc.parse({ v: 1, title: '', content });
    const total = docChars(doc);
    editor = new Editor({
      extensions: [
        StarterKit.configure({ document: false }),
        DocNode,
        MediaNode.extend({ addNodeView: null }),
        EmojiNode.extend({ addNodeView: null }),
        MentionNode.extend({ addNodeView: null }),
        Table.extend({ group: 'rtTable' }),
        TableRow,
        TableHeader.extend({ content: '(paragraph+ | media)' }),
        TableCell.extend({ content: '(paragraph+ | media)' }),
      ],
      content: toEditor({ doc, pictures: {} }, new Set(['tada'])),
    });
    expect(overDecorations(editor.state.doc, total).find()).toEqual([]);
    expect(overDecorations(editor.state.doc, total - 1).find().length).toBeGreaterThan(0);
  });
}
