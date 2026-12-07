// @vitest-environment happy-dom
// Media in the editor (openspec: add-richtext-app, « Médias dans le document », « Tableaux »): an image uploaded in a
// table's cell (chosen at the caret, dropped there) gets its server id when the upload ends, its « Envoi… » gone;
// refused, it goes; « Remplacer » puts the picked media in place — at the root or in a cell —, its alignment kept, its
// size and caption between an image and a GIF. A headless editor on the same schema (no React views).
import { Editor } from '@tiptap/core';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import { NodeSelection, TextSelection } from '@tiptap/pm/state';
import { StarterKit } from '@tiptap/starter-kit';
import type { GifRef, StickerView, UploadResult } from '@slopesque/shared';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

let answer: (r: UploadResult) => void = () => {};
const usages: string[] = [];
vi.mock('../../../app/upload', () => ({
  upload: (usage: string) => (usages.push(usage), new Promise<UploadResult>(res => (answer = res))),
}));
vi.mock('../../../lib/image-file', () => ({
  readPicture: (file: File) =>
    Promise.resolve({ file, url: 'blob:local', w: 640, h: 400, preview: true, animated: false, error: '' }),
}));
const fails: string[] = [];
vi.mock('../../../app/store', () => ({ useStore: { getState: () => ({ fail: (m: string) => fails.push(m) }) } }));

const { DocNode, MediaNode } = await import('./nodes');
const { addGif, addImages, addSticker, CELL_TAKEN, findUpload, kept } = await import('./media');
const { uploadingIn } = await import('../convert');
const { DocUpload } = await import('./extensions');

const CELL = '(paragraph+ | media)';
const td = (text: string) => ({
  type: 'tableCell',
  content: [{ type: 'paragraph', content: text ? [{ type: 'text', text }] : [] }],
});
const image = (attrs: Record<string, unknown>) => ({
  type: 'media',
  attrs: {
    kind: 'image',
    ref: 'old',
    gif: null,
    size: 's',
    align: 'center',
    caption: 'Vue',
    src: '/media/old',
    ...attrs,
  },
});
const content = {
  type: 'doc',
  content: [
    image({}),
    { type: 'paragraph', content: [{ type: 'text', text: 'Scores' }] },
    {
      type: 'table',
      content: [
        { type: 'tableRow', content: [td('Léa'), td('')] },
        { type: 'tableRow', content: [td('Hugo'), { type: 'tableCell', content: [image({ ref: 'cell' })] }] },
      ],
    },
  ],
};
let editor: Editor;
const makeEditor = (usage: 'chat' | 'poll' = 'chat') =>
  new Editor({
    extensions: [
      DocUpload(usage),
      StarterKit.configure({ document: false }),
      DocNode,
      MediaNode.extend({ addNodeView: null }),
      Table.extend({ group: 'rtTable' }),
      TableRow,
      TableHeader.extend({ content: CELL }),
      TableCell.extend({ content: CELL }),
    ],
    content,
  });
beforeEach(() => {
  fails.length = 0;
  usages.length = 0;
  editor = makeEditor();
});
afterEach(() => editor.destroy());

const file = () => new File([new Uint8Array(8)], 'shot.png', { type: 'image/png' });
const ok = (id: string): UploadResult => ({ ok: true, value: { id, url: `/media/${id}`, w: 640, h: 400 } });
/** Each media: where it is (`root` or `cell`) and its attributes. */
const media = () => {
  const out: { at: string; attrs: Record<string, unknown> }[] = [];
  editor.state.doc.descendants((n, _pos, parent) => {
    if (n.type.name === 'media') out.push({ at: parent?.type.name === 'doc' ? 'root' : 'cell', attrs: n.attrs });
  });
  return out;
};
const posOf = (ref: string) => {
  let at = -1;
  editor.state.doc.descendants((n, pos) => {
    if (n.type.name === 'media' && n.attrs.ref === ref) at = pos;
  });
  return at;
};
/** The position inside the empty cell (its paragraph). */
const emptyCell = () => {
  let at = -1;
  editor.state.doc.descendants((n, pos) => {
    if (at < 0 && n.type.name === 'tableCell' && !n.textContent && n.firstChild?.type.name === 'paragraph')
      at = pos + 2;
  });
  return at;
};
/** The upload asked, then answered `r` (the promise chain run). */
async function uploaded(go: Promise<void>, r: UploadResult) {
  await vi.waitFor(() => expect(uploadingIn(editor.getJSON())).toBe(true));
  answer(r);
  await go;
}

test('an image chosen in an empty cell: uploading there, then the server’s, nothing left uploading', async () => {
  editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, emptyCell())));
  const go = addImages(editor, [file()]);
  await vi.waitFor(() => expect(media()).toHaveLength(3));
  const token = media().find(m => m.attrs.upload)!.attrs.upload as string;
  expect(findUpload(editor.state.doc, token)?.node.attrs.src).toBe('blob:local');
  await uploaded(go, ok('new'));
  expect(media().find(m => m.attrs.ref === 'new')).toMatchObject({
    at: 'cell',
    attrs: { kind: 'image', src: '/media/new', upload: null, size: 'm' },
  });
  expect(uploadingIn(editor.getJSON())).toBe(false);
  expect(usages).toEqual(['chat']);
});

test('the usage of an upload is the editor’s (its profile’s)', async () => {
  editor.destroy();
  editor = makeEditor('poll');
  await uploaded(addImages(editor, [file()]), ok('other'));
  expect(usages).toEqual(['poll']);
});

test('an image dropped in an empty cell goes in it; in a cell with text, a word and no upload', async () => {
  await uploaded(addImages(editor, [file()], emptyCell()), ok('dropped'));
  expect(media().find(m => m.attrs.ref === 'dropped')?.at).toBe('cell');
  let lea = -1;
  editor.state.doc.descendants((n, pos) => {
    if (n.isText && n.text === 'Léa') lea = pos + 1;
  });
  await addImages(editor, [file()], lea);
  expect(fails).toEqual([CELL_TAKEN]);
  expect(media()).toHaveLength(3);
});

test('an upload refused: the image in the cell goes, the message said', async () => {
  editor.view.dispatch(editor.state.tr.setSelection(TextSelection.create(editor.state.doc, emptyCell())));
  await uploaded(addImages(editor, [file()]), { ok: false, error: 'Trop lourde.' });
  expect(media()).toHaveLength(2);
  expect(fails).toEqual(['Trop lourde.']);
});

test('Remplacer in a cell: the new image there, its alignment, size and caption kept', async () => {
  await uploaded(addImages(editor, [file()], posOf('cell'), true), ok('again'));
  expect(media()).toHaveLength(2);
  expect(media()[1]).toMatchObject({
    at: 'cell',
    attrs: { ref: 'again', src: '/media/again', size: 's', align: 'center', caption: 'Vue', upload: null },
  });
});

test('Remplacer by a GIF keeps size and caption (the media still selected), by a sticker only the alignment', () => {
  const gif: GifRef = {
    id: 'x',
    provider: 'tenor',
    url: 'https://example.test/x.gif',
    w: 200,
    h: 120,
    title: 'x',
    original: null,
  };
  editor.view.dispatch(editor.state.tr.setSelection(NodeSelection.create(editor.state.doc, posOf('old'))));
  addGif(editor, gif, posOf('old'));
  expect(editor.state.selection).toBeInstanceOf(NodeSelection); // still selected: its bar stays
  expect((editor.state.selection as NodeSelection).node.attrs.kind).toBe('gif');
  expect(media()[0]).toMatchObject({ at: 'root', attrs: { kind: 'gif', size: 's', align: 'center', caption: 'Vue' } });
  const st: StickerView = {
    id: 'st',
    src: '/media/st',
    w: 64,
    h: 64,
    animated: false,
    bytes: 1_000,
    by: 'lea',
    at: 0,
    updatedBy: null,
    updatedAt: null,
  };
  addSticker(editor, st, posOf('cell'));
  expect(media()[1]).toMatchObject({
    at: 'cell',
    attrs: { kind: 'sticker', ref: 'st', size: 's', align: 'center', caption: null },
  });
  expect(kept({ kind: 'sticker', size: 'l', align: 'right', caption: null }, 'image')).toEqual({ align: 'right' });
});
