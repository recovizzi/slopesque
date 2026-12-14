// A book's page text between the editor and its document (openspec: add-book-app, « Dialecte « livre » du
// document »): its styles kept (simple marks, colour, font, size, highlight, a line's alignment — justified — and
// spacing), what a book does not hold dropped (a link, a mention, code, a GIF, a value out of its bounds), a picture by
// its file's fingerprint (one still on its way left out), and the way back.
import { bookDoc, type BookDoc } from '@slopesque/shared';
import { describe, expect, test } from 'vitest';
import { bookFromEditor, bookToEditor } from './convert-book';
import type { PmNode } from './convert';

const REF = 'a'.repeat(64);
const text = (t: string, marks: PmNode['marks'] = []): PmNode => ({ type: 'text', text: t, marks });
const para = (content: PmNode[], attrs: Record<string, unknown> = {}): PmNode => ({
  type: 'paragraph',
  attrs: { align: null, leading: null, ...attrs },
  content,
});
const doc = (...content: PmNode[]): PmNode => ({ type: 'doc', content });

describe('bookFromEditor', () => {
  test('keeps the styles a book holds, each part checked', () => {
    const { doc: d } = bookFromEditor(
      doc(
        para(
          [
            text('Il était', [
              { type: 'bold' },
              { type: 'textStyle', attrs: { color: '#aa3300', font: { kind: 'builtin', key: 'caveat' }, size: 18 } },
            ]),
            text(' une fois', [{ type: 'highlight', attrs: { color: '#ffee00' } }]),
          ],
          { align: 'justify', leading: 1.5 },
        ),
        {
          type: 'heading',
          attrs: { level: 1, align: 'center', leading: null },
          content: [text('Titre', [{ type: 'textStyle', attrs: { font: { kind: 'book', family: 'Ma Police' } } }])],
        },
      ),
    );
    expect(bookDoc.safeParse(d).success).toBe(true);
    expect(d.content[0]).toEqual({
      type: 'paragraph',
      attrs: { align: 'justify', leading: 1.5 },
      content: [
        {
          type: 'text',
          text: 'Il était',
          marks: [
            { type: 'bold' },
            { type: 'textStyle', attrs: { color: '#aa3300', font: { kind: 'builtin', key: 'caveat' }, size: 18 } },
          ],
        },
        { type: 'text', text: ' une fois', marks: [{ type: 'highlight', attrs: { color: '#ffee00' } }] },
      ],
    });
    expect(d.content[1]).toMatchObject({ type: 'heading', attrs: { level: 1, align: 'center' } });
  });

  test('drops what a book does not hold, clamps what is out of bounds', () => {
    const { doc: d } = bookFromEditor(
      doc(
        para(
          [
            text('lien', [{ type: 'link', attrs: { href: 'https://example.org' } }, { type: 'code' }]),
            { type: 'mention', attrs: { id: 'x', label: 'Léa' } },
            text(' grand', [
              { type: 'textStyle', attrs: { size: 9000, color: 'red', font: { kind: 'builtin', key: 'comic' } } },
            ]),
            text(' vide', [{ type: 'textStyle', attrs: { color: null } }]),
          ],
          { align: 'left', leading: 9 },
        ),
        { type: 'codeBlock', content: [text('x')] },
        {
          type: 'media',
          attrs: { kind: 'gif', ref: null, gif: { id: 'g' }, src: 'https://x', size: 'm', align: 'left' },
        },
      ),
    );
    expect(d.content).toEqual([
      {
        type: 'paragraph',
        attrs: { align: null, leading: 3 },
        content: [
          { type: 'text', text: 'lien', marks: [] },
          {
            type: 'text',
            text: ' grand',
            marks: [{ type: 'textStyle', attrs: { color: null, font: null, size: 400 } }],
          },
          { type: 'text', text: ' vide', marks: [] },
        ],
      },
    ]);
    expect(bookDoc.safeParse(d).success).toBe(true);
  });

  test('an empty editor is one empty line', () => {
    expect(bookFromEditor(doc()).doc.content).toEqual([
      { type: 'paragraph', attrs: { align: null, leading: null }, content: [] },
    ]);
  });

  test("a picture by its file's fingerprint, put apart; one on its way left out", () => {
    const pic = (ref: string | null, src: string | null) => ({
      type: 'media',
      attrs: {
        kind: 'image',
        ref,
        gif: null,
        src,
        w: 40,
        h: 30,
        animated: false,
        size: 's',
        align: 'center',
        caption: ' Un chat ',
      },
    });
    const r = bookFromEditor(doc(pic(REF, 'blob:x'), pic(null, 'blob:y'), pic('not-a-blob', 'blob:z')));
    expect(r.doc.content).toEqual([
      { type: 'media', attrs: { kind: 'image', ref: REF, size: 's', align: 'center', caption: 'Un chat' } },
    ]);
    expect(r.pictures).toEqual({ [REF]: { src: 'blob:x', full: null, w: 40, h: 30, animated: false } });
  });
});

describe('bookToEditor', () => {
  test('comes back as it went, its pictures with their address', () => {
    const d: BookDoc = {
      v: 1,
      dialect: 'book',
      content: [
        {
          type: 'paragraph',
          attrs: { align: 'right', leading: 1.2 },
          content: [
            { type: 'text', text: 'Bonjour', marks: [{ type: 'italic' }] },
            { type: 'hardBreak' },
            { type: 'text', text: 'toi', marks: [{ type: 'highlight', attrs: { color: '#00ff00' } }] },
          ],
        },
        { type: 'blockquote', content: [{ type: 'paragraph', attrs: { align: null, leading: null }, content: [] }] },
        {
          type: 'orderedList',
          attrs: { start: 3 },
          content: [
            { type: 'listItem', content: [{ type: 'paragraph', attrs: { align: null, leading: null }, content: [] }] },
          ],
        },
        { type: 'horizontalRule' },
        { type: 'media', attrs: { kind: 'image', ref: REF, size: 'm', align: 'left', caption: null } },
      ],
    };
    const pictures = { [REF]: { src: 'blob:p', full: null, w: 10, h: 20, animated: false } };
    const json = bookToEditor({ doc: d, pictures });
    expect(json.content?.at(-1)).toEqual({
      type: 'media',
      attrs: {
        kind: 'image',
        ref: REF,
        size: 'm',
        align: 'left',
        caption: null,
        gif: null,
        src: 'blob:p',
        w: 10,
        h: 20,
        animated: false,
      },
    });
    expect(bookFromEditor(json)).toEqual({ doc: d, pictures });
  });

  test('a picture whose file is gone shows as gone', () => {
    const d: BookDoc = {
      v: 1,
      dialect: 'book',
      content: [{ type: 'media', attrs: { kind: 'image', ref: REF, size: 'm', align: 'left', caption: null } }],
    };
    expect(bookToEditor({ doc: d, pictures: {} }).content?.[0].attrs).toMatchObject({ src: null, w: 0, h: 0 });
  });
});
