// Texte riche fonts (openspec: add-book-app, « Polices dans le Texte riche », T-161b), against the built server (dist/):
// a title in Fredoka and a word in Caveat kept and shown as sent; a key outside the bundled fonts refused, a book's own
// font too (its reference is the book's dialect, never the chat's); a book's document refused whole.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { emptyBookDoc, type DocInline } from '@slopesque/shared';
import { dbUp, startServer, type Server } from './support/server.js';
import { post, refused } from './support/richtext.js';
import { dataOf, doc } from './support/richtext-fixtures.js';

const inFont = (text: string, key: string): DocInline =>
  ({ type: 'text', text, marks: [{ type: 'font', attrs: { key } }] }) as DocInline;

describe.skipIf(!dbUp)('Texte riche fonts', () => {
  let srv: Server;
  beforeAll(async () => {
    srv = await startServer();
  });
  afterAll(() => srv?.stop());

  it('keeps a bundled font, refuses another key and a book’s document', async () => {
    const key = await srv.room();
    const a = await srv.player({ name: 'Léa', join: key }),
      b = await srv.player({ name: 'Hugo', join: key });
    const sent = doc(
      '',
      { type: 'heading', attrs: { level: 1, align: null }, content: [inFont('Un titre en Fredoka', 'fredoka')] },
      { type: 'paragraph', attrs: { align: null }, content: [inFont('un mot', 'caveat')] },
    );
    const m = await post(a, b, sent);
    expect(dataOf(m).doc.content).toEqual(sent.content);
    expect(m.text).toBe('Un titre en Fredoka');

    const para = (inline: unknown) => ({
      v: 1,
      title: '',
      content: [{ type: 'paragraph', attrs: { align: null }, content: [inline] }],
    });
    expect(await refused(a, para(inFont('x', 'Comic Sans')))).toBeTruthy();
    const bookFont = {
      type: 'text',
      text: 'x',
      marks: [{ type: 'font', attrs: { key: { kind: 'book', family: 'Ma Police' } } }],
    };
    expect(await refused(a, para(bookFont))).toBeTruthy();
    const styled = {
      type: 'text',
      text: 'x',
      marks: [{ type: 'textStyle', attrs: { color: '#ff0000', font: null, size: 12 } }],
    };
    expect(await refused(a, para(styled))).toBeTruthy();
    expect(await refused(a, emptyBookDoc())).toBeTruthy();
  });
});
