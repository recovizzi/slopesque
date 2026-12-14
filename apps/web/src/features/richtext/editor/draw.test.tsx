// @vitest-environment happy-dom
// « Modifier dans Dessin » (openspec add-draw-app, richtext-app « Modifier une image dans Dessin »): on an image's bar
// only (not a GIF, not a sticker); its file read (the large version, else the one shown), Dessin asked with the return
// path « Remplacer l'image du document »: the drawing goes in that image's place wherever it went — its size,
// alignment and caption kept, uploaded, the server's picture —, a refusal brings the image back and is said; the image
// removed: « L'image n'est plus dans le document. ». A headless editor on the same schema.
import { Editor } from '@tiptap/core';
import type { ReactNodeViewProps } from '@tiptap/react';
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import { StarterKit } from '@tiptap/starter-kit';
import type { UploadResult } from '@slopesque/shared';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { DrawRequest } from '../../draw/app/request';

let answer: (r: UploadResult) => void = () => {};
const upload = () => new Promise<UploadResult>(res => (answer = res));
vi.mock('../../../lib/image-file', () => ({
  readPicture: (file: File) =>
    Promise.resolve({ file, url: 'blob:drawn', w: 900, h: 600, preview: true, animated: false, error: '' }),
}));
const words: string[] = [];
vi.mock('../../../app/store', () => ({
  useStore: { getState: () => ({ fail: (m: string) => words.push(m), toast: (m: string) => words.push(m) }) },
}));
const opened: DrawRequest[] = [];
vi.mock('../../draw/app/request', () => ({ openInDraw: (r: DrawRequest) => opened.push(r) }));

const { DocNode, MediaNode } = await import('./nodes');
const { DocUpload } = await import('./extensions');
const { DRAW_WORDS, editInDraw, replacePath } = await import('./draw');
const { MediaView } = await import('./MediaView');
const { PicksProvider } = await import('./picks');
const { WritingProvider } = await import('./parts');
const { CHAT_PARTS } = await import('./profile');

const image = (attrs: Record<string, unknown> = {}) => ({
  type: 'media',
  attrs: {
    kind: 'image',
    ref: 'cake',
    gif: null,
    size: 'm',
    align: 'center',
    caption: 'Le gâteau',
    src: 'http://s.test/media/cake.webp',
    w: 800,
    h: 600,
    ...attrs,
  },
});
const CELL = '(paragraph+ | media)';
const para = (text: string) => ({ type: 'paragraph', content: [{ type: 'text', text }] });
let editor: Editor;
let fetched: string[];
beforeEach(() => {
  words.length = 0;
  opened.length = 0;
  fetched = [];
  vi.stubGlobal('fetch', (url: string) => {
    fetched.push(url);
    return Promise.resolve(
      url.endsWith('/full')
        ? new Response('', { status: 404 })
        : new Response(new Blob(['shown'], { type: 'image/webp' })),
    );
  });
  editor = new Editor({
    extensions: [
      DocUpload('chat', { upload, fail: m => words.push(m) }),
      StarterKit.configure({ document: false }),
      DocNode,
      MediaNode.extend({ addNodeView: null }),
      Table.extend({ group: 'rtTable' }),
      TableRow,
      TableHeader.extend({ content: CELL }),
      TableCell.extend({ content: CELL }),
    ],
    content: { type: 'doc', content: [para('Samedi chez Tom'), image(), para('Au chocolat')] },
  });
});
afterEach(() => {
  editor.destroy();
  vi.unstubAllGlobals();
});

const mediaAt = () => {
  let found: { pos: number; attrs: Record<string, unknown> } | null = null;
  editor.state.doc.descendants((n, pos) => {
    if (n.type.name === 'media') found = { pos, attrs: n.attrs };
  });
  return found as { pos: number; attrs: Record<string, unknown> } | null;
};
const drawing = () => new Blob(['drawn'], { type: 'image/webp' });

describe('asking Dessin', () => {
  test('the file read (no large version: the one shown), Dessin asked with the caption as name and the way back', async () => {
    await editInDraw(editor, mediaAt()!.pos);
    expect(fetched).toEqual(['http://s.test/media/cake/full', 'http://s.test/media/cake.webp']);
    expect(opened).toHaveLength(1);
    expect(opened[0]).toMatchObject({ rotation: 0, name: 'Le gâteau' });
    expect(await opened[0]!.image.text()).toBe('shown');
    expect(opened[0]!.back).toMatchObject({ label: 'Remplacer l’image du document', icon: 'richText' });
    // its slot set, not a step: an undo leaves it
    const slot = mediaAt()!.attrs.slot;
    expect(typeof slot).toBe('string');
    editor.commands.undo();
    expect(mediaAt()!.attrs.slot).toBe(slot);
  });
  test('unreadable: said, Dessin not asked', async () => {
    vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')));
    await editInDraw(editor, mediaAt()!.pos);
    expect(words).toEqual([DRAW_WORDS.unreadable]);
    expect(opened).toHaveLength(0);
  });
});

describe('the way back', () => {
  test('moved meanwhile: the drawing in its place, size, alignment and caption kept, then the server’s', async () => {
    await editInDraw(editor, mediaAt()!.pos);
    editor.commands.insertContentAt(0, para('Anniversaire d’Inès')); // the image moves down
    const done = opened[0]!.back!.deliver(drawing());
    await vi.waitFor(() => expect(mediaAt()!.attrs.upload).toBeTruthy());
    expect(mediaAt()!.attrs).toMatchObject({ src: 'blob:drawn', size: 'm', align: 'center', caption: 'Le gâteau' });
    answer({ ok: true, value: { id: 'drawn', url: '/media/drawn', w: 900, h: 600 } });
    expect(await done).toBeNull();
    expect(mediaAt()!.attrs).toMatchObject({ ref: 'drawn', src: '/media/drawn', upload: null, caption: 'Le gâteau' });
    expect(words).toEqual([]); // the success is said by the export window, in the path's words
    expect(opened[0]!.back!.done).toBe(DRAW_WORDS.done);
    // the slot stays: delivered again, it replaces the drawing
    expect(mediaAt()!.attrs.slot).toBeTruthy();
  });
  test('refused by the server: the image before comes back, the refusal given back (said by Dessin)', async () => {
    await editInDraw(editor, mediaAt()!.pos);
    const done = opened[0]!.back!.deliver(drawing());
    await vi.waitFor(() => expect(mediaAt()!.attrs.upload).toBeTruthy());
    answer({ ok: false, error: 'Image trop lourde' });
    expect(await done).toBe('Image trop lourde');
    expect(mediaAt()!.attrs).toMatchObject({ ref: 'cake', src: 'http://s.test/media/cake.webp', upload: null });
    expect(words).toEqual([]);
  });
  test('the image removed, or the editor gone: « L’image n’est plus dans le document. »', async () => {
    await editInDraw(editor, mediaAt()!.pos);
    const back = opened[0]!.back!;
    const { pos } = mediaAt()!;
    editor.commands.deleteRange({ from: pos, to: pos + 1 });
    expect(mediaAt()).toBeNull();
    expect(await back.deliver(drawing())).toBe(DRAW_WORDS.gone);
    editor.destroy();
    expect(await replacePath(editor, 'x').deliver(drawing())).toBe(DRAW_WORDS.gone);
  });
});

describe('the bar', () => {
  const bar = (attrs: Record<string, unknown>) => {
    const props: Partial<ReactNodeViewProps> = {
      editor,
      node: editor.schema.nodeFromJSON(image(attrs)),
      selected: true,
      updateAttributes: () => {},
      deleteNode: () => {},
      getPos: () => 1,
    };
    return render(
      <WritingProvider value={{ dialect: 'chat', parts: CHAT_PARTS }}>
        <PicksProvider>
          <MediaView {...(props as ReactNodeViewProps)} />
        </PicksProvider>
      </WritingProvider>,
    );
  };
  test('an image: « Modifier dans Dessin » before « Remplacer »; a GIF, a sticker, a picture gone: not', () => {
    bar({});
    const names = screen.getAllByRole('button').map(b => b.textContent);
    expect(names.indexOf('Modifier dans Dessin')).toBe(names.indexOf('Remplacer') - 1);
    for (const attrs of [{ kind: 'gif' }, { kind: 'sticker' }, { src: null }]) {
      cleanup();
      bar(attrs);
      expect(screen.queryByRole('button', { name: 'Modifier dans Dessin' })).toBeNull();
    }
  });
});
