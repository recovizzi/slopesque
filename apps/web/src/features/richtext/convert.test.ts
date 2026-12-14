import { checkDoc, richDoc, type RichDoc } from '@slopesque/shared';
import { describe, expect, it } from 'vitest';
import { fromEditor, toEditor, type PmNode } from './convert';

const PIC = '0b7c6a1e-1111-4222-8333-944455566677';
const HUGO = '6c1f7a7e-6a3b-4e4c-9d7e-1b2c3d4e5f60';

/** What Tiptap gives for a small document: empty paragraphs without content, unmarked texts without marks, a link
 *  with its rendering attributes, a code block's language, an ordered list's type. */
const tiptap: PmNode = {
  type: 'doc',
  content: [
    {
      type: 'paragraph',
      content: [
        { type: 'text', text: 'Salut ' },
        { type: 'text', text: 'tous', marks: [{ type: 'bold' }, { type: 'textStyle', attrs: { color: 'red' } }] },
        { type: 'text', text: ' ' },
        { type: 'emoji', attrs: { name: 'ouf' } },
        { type: 'text', text: ' ' },
        { type: 'mention', attrs: { id: HUGO, label: 'Hugo', mentionSuggestionChar: '@' } },
      ],
    },
    { type: 'paragraph' },
    { type: 'heading', attrs: { level: 1, align: 'center' }, content: [{ type: 'text', text: 'Titre' }] },
    {
      type: 'orderedList',
      attrs: { start: 3, type: null },
      content: [{ type: 'listItem', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'un' }] }] }],
    },
    {
      type: 'taskList',
      content: [{ type: 'taskItem', attrs: { checked: true }, content: [{ type: 'paragraph' }] }],
    },
    {
      type: 'paragraph',
      content: [
        {
          type: 'text',
          text: 'lien',
          marks: [{ type: 'link', attrs: { href: 'https://example.org', target: '_blank', rel: 'x', class: null } }],
        },
      ],
    },
    {
      type: 'codeBlock',
      attrs: { language: null },
      content: [{ type: 'text', text: 'a\nb', marks: [{ type: 'bold' }] }],
    },
    {
      type: 'media',
      attrs: {
        kind: 'image',
        ref: PIC,
        gif: null,
        size: 's',
        align: 'center',
        caption: '  la donne ',
        src: 'blob:x',
        w: 640,
        h: 380,
        animated: false,
      },
    },
    { type: 'horizontalRule' },
  ],
};

describe('fromEditor', () => {
  const { doc, pictures } = fromEditor(tiptap, '  Règles ');
  it('gives a document the server accepts', () => {
    expect(richDoc.safeParse(doc).success).toBe(true);
    expect(checkDoc(doc)).toBeNull();
    expect(doc.title).toBe('Règles');
  });
  it('keeps the allowed marks, writes an emoji as its text, joins the neighbour texts', () => {
    expect(doc.content[0]).toEqual({
      type: 'paragraph',
      attrs: { align: null },
      content: [
        { type: 'text', text: 'Salut ', marks: [] },
        { type: 'text', text: 'tous', marks: [{ type: 'bold' }] },
        { type: 'text', text: ' :ouf: ', marks: [] },
        { type: 'mention', attrs: { id: HUGO, label: 'Hugo' } },
      ],
    });
    expect(doc.content[1]).toEqual({ type: 'paragraph', attrs: { align: null }, content: [] });
  });
  it('keeps a heading’s alignment, none for a line left as it was', () => {
    expect(doc.content[2]).toMatchObject({ type: 'heading', attrs: { level: 1, align: 'center' } });
    expect(doc.content[0]).toMatchObject({ type: 'paragraph', attrs: { align: null } });
  });
  it('keeps a link by its address, a code block without marks, a list with its start', () => {
    expect(doc.content[5]).toMatchObject({
      content: [{ marks: [{ type: 'link', attrs: { href: 'https://example.org' } }] }],
    });
    expect(doc.content[6]).toEqual({ type: 'codeBlock', content: [{ type: 'text', text: 'a\nb', marks: [] }] });
    expect(doc.content[3]).toMatchObject({ type: 'orderedList', attrs: { start: 3 } });
  });
  it('takes the media picture apart, its caption trimmed', () => {
    expect(doc.content[7]).toEqual({
      type: 'media',
      attrs: { kind: 'image', ref: PIC, gif: null, size: 's', align: 'center', caption: 'la donne' },
    });
    expect(pictures[PIC]).toEqual({ src: 'blob:x', full: null, w: 640, h: 380, animated: false });
  });
  it('keeps a run in a bundled font, never another one', () => {
    const d = fromEditor(
      {
        type: 'doc',
        content: [
          {
            type: 'paragraph',
            content: [
              { type: 'text', text: 'Fredoka', marks: [{ type: 'font', attrs: { key: 'fredoka' } }] },
              { type: 'text', text: ' et rien', marks: [{ type: 'font', attrs: { key: 'Comic Sans' } }] },
            ],
          },
        ],
      },
      '',
    ).doc;
    expect(d.content[0]).toMatchObject({
      content: [
        { text: 'Fredoka', marks: [{ type: 'font', attrs: { key: 'fredoka' } }] },
        { text: ' et rien', marks: [] },
      ],
    });
    expect(richDoc.safeParse(d).success).toBe(true);
    expect(fromEditor(toEditor({ doc: d, pictures: {} }, new Set()), '').doc).toEqual(d);
  });

  it('gives an empty paragraph for an empty editor', () => {
    expect(fromEditor({ type: 'doc', content: [] }, '').doc.content).toEqual([
      { type: 'paragraph', attrs: { align: null }, content: [] },
    ]);
  });
});

describe('toEditor', () => {
  it('shows the room emoji as nodes (not in code), the media with their picture, and comes back the same', () => {
    const { doc, pictures } = fromEditor(tiptap, 'Règles');
    const back = toEditor({ doc, pictures }, new Set(['ouf']));
    expect(back.content![0]!.content![2]).toEqual({ type: 'text', text: ' ' });
    expect(back.content![0]!.content![3]).toEqual({ type: 'emoji', attrs: { name: 'ouf' } });
    expect(back.content![7]!.attrs).toMatchObject({ src: 'blob:x', w: 640, h: 380, caption: 'la donne' });
    expect(fromEditor(back, 'Règles')).toEqual({ doc, pictures });
  });
  it('leaves an unknown name as text, and a gone picture without address', () => {
    const doc: RichDoc = {
      v: 1,
      title: '',
      content: [
        { type: 'paragraph', attrs: { align: null }, content: [{ type: 'text', text: ':ouf: et :gg:', marks: [] }] },
        { type: 'media', attrs: { kind: 'sticker', ref: PIC, gif: null, size: 's', align: 'left', caption: null } },
      ],
    };
    const back = toEditor({ doc, pictures: { [PIC]: null } }, new Set(['gg']));
    expect(back.content![0]!.content).toEqual([
      { type: 'text', text: ':ouf: et ' },
      { type: 'emoji', attrs: { name: 'gg' } },
    ]);
    expect(back.content![1]!.attrs).toMatchObject({ src: null, kind: 'sticker' });
  });
});
