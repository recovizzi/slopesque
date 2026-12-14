import { describe, expect, it } from 'vitest';
import { FONT_KEYS } from './fonts.js';
import { richDoc } from './rich-doc.js';
import {
  BOOK_DOC_LIMITS,
  bookDoc,
  bookDocBlobs,
  bookDocFonts,
  checkBookDoc,
  emptyBookDoc,
  fontCss,
  fontRef,
  minTextSize,
  type BookBlock,
  type BookDoc,
  type BookInline,
  type BookMark,
  type BookText,
} from './rich-doc-book.js';
import { docText } from './rich-doc-text.js';
import { mapBookInlines } from './syntax.js';

const BLOB = 'a'.repeat(64);
const t = (text: string, ...marks: BookMark[]): BookText => ({ type: 'text', text, marks });
const p = (content: BookInline[], attrs: Partial<{ align: 'justify' | null; leading: number | null }> = {}) =>
  ({ type: 'paragraph', attrs: { align: null, leading: null, ...attrs }, content }) satisfies BookBlock;
const doc = (...content: BookDoc['content']): BookDoc => ({ v: 1, dialect: 'book', content });
const styled = (color: string | null, size: number | null): BookMark => ({
  type: 'textStyle',
  attrs: { color, size, font: null },
});

/** A page: a highlighted title, two justified paragraphs, a picture of the book. */
const page = doc(
  {
    type: 'heading',
    attrs: { level: 1, align: 'center', leading: 1.2 },
    content: [t('Pipo le petit nuage', { type: 'highlight', attrs: { color: '#ffe08a' } })],
  },
  p([t('Un matin, le vent lui souffla : '), t('« Viens ! »', { type: 'bold' }, styled('#3a3550', 20))], {
    align: 'justify',
  }),
  { type: 'media', attrs: { kind: 'image', ref: BLOB, size: 'm', align: 'center', caption: 'Le pré' } },
  p([t('Et Pipo s’envola.', { type: 'italic' })], { align: 'justify', leading: 1.6 }),
);

describe('bookDoc', () => {
  it('takes every style of a book page (TS-RIC-09)', () => {
    expect(bookDoc.parse(page)).toEqual(page);
    expect(bookDoc.parse(emptyBookDoc())).toEqual(emptyBookDoc());
    const fonts = doc(
      p([
        t('a', { type: 'textStyle', attrs: { color: null, size: null, font: { kind: 'builtin', key: 'caveat' } } }),
        t('b', { type: 'textStyle', attrs: { color: null, size: 12, font: { kind: 'book', family: 'Ma Police' } } }),
        t('c', { type: 'underline' }, { type: 'strike' }),
        { type: 'hardBreak' },
      ]),
      {
        type: 'bulletList',
        content: [{ type: 'listItem', content: [p([t('un')])] }],
      },
      { type: 'orderedList', attrs: { start: 3 }, content: [{ type: 'listItem', content: [p([t('deux')])] }] },
      { type: 'blockquote', content: [p([t('cité')])] },
      { type: 'horizontalRule' },
    );
    expect(bookDoc.safeParse(fonts).success).toBe(true);
  });

  it('refuses what a book has not (TS-RIC-10)', () => {
    const bad = (x: unknown) => expect(bookDoc.safeParse(x).success).toBe(false);
    const inPara = (inline: unknown) => doc(p([inline as BookInline]));
    bad(inPara({ type: 'mention', attrs: { id: 'everyone', label: 'everyone' } }));
    bad(inPara({ type: 'text', text: 'x', marks: [{ type: 'link', attrs: { href: 'https://a.fr' } }] }));
    bad(inPara({ type: 'text', text: 'x', marks: [{ type: 'code' }] }));
    bad(inPara({ type: 'text', text: 'x', marks: [{ type: 'font', attrs: { key: 'caveat' } }] }));
    bad(doc({ type: 'codeBlock', content: [] } as never));
    bad(doc({ type: 'taskList', content: [] } as never));
    bad(doc({ type: 'table', content: [] } as never));
    bad(doc({ type: 'media', attrs: { kind: 'gif', ref: null, size: 'm', align: 'left', caption: null } } as never));
    bad(doc({ type: 'media', attrs: { kind: 'image', ref: 'not-a-hash', size: 'm', align: 'left', caption: null } }));
    bad({ ...page, title: 'Un titre' });
    bad({ v: 1, content: page.content }); // the chat's dialect
    bad(doc(p([t('x', { type: 'textStyle', attrs: { color: 'red', size: null, font: null } })])));
    bad(doc(p([t('x', styled(null, BOOK_DOC_LIMITS.size.max + 1))])));
    bad(doc(p([t('x')], { leading: 5 })));
    const comic = { type: 'textStyle', attrs: { color: null, size: null, font: { kind: 'builtin', key: 'comic' } } };
    bad(inPara({ type: 'text', text: 'x', marks: [comic] }));
  });

  it('is never a chat document, and a chat document is never one', () => {
    expect(richDoc.safeParse(page).success).toBe(false);
    expect(
      bookDoc.safeParse({ v: 1, title: '', content: [{ type: 'paragraph', attrs: { align: null }, content: [] }] })
        .success,
    ).toBe(false);
  });

  it('has no character limit but bounds its nodes, nesting and pictures', () => {
    const long = doc(p([t('a'.repeat(50_000))]));
    expect(bookDoc.safeParse(long).success).toBe(true);
    const picture = page.content[2]!;
    expect(checkBookDoc(doc(...Array.from({ length: BOOK_DOC_LIMITS.media + 1 }, () => picture)))).toMatch(/images/);
    let deep: BookBlock = p([t('x')]);
    for (let i = 0; i < 14; i++) deep = { type: 'blockquote', content: [deep] };
    expect(checkBookDoc(doc(deep))).toMatch(/niveaux/);
    expect(bookDoc.safeParse(doc(deep)).success).toBe(false);
  });
});

describe('fontRef', () => {
  it('names a bundled font or a font of the book', () => {
    for (const key of FONT_KEYS) expect(fontRef.safeParse({ kind: 'builtin', key }).success).toBe(true);
    expect(fontRef.safeParse({ kind: 'book', family: 'Ma Police' }).success).toBe(true);
    expect(fontRef.safeParse({ kind: 'builtin', key: 'Comic Sans' }).success).toBe(false);
    expect(fontRef.safeParse({ kind: 'book', family: '' }).success).toBe(false);
  });
  it('is written in CSS: a bundled one by its stack, a book one quoted, without quotes of its own', () => {
    expect(fontCss({ kind: 'builtin', key: 'lora' }, k => `'${k}', serif`)).toBe(`'lora', serif`);
    expect(fontCss({ kind: 'book', family: `L'é"crit\\` }, () => '')).toBe(`'Lécrit'`);
  });
});

describe('a book document read', () => {
  it('gives its text: the title then the paragraphs, without any style', () => {
    expect(docText(page)).toEqual({
      text: 'Pipo le petit nuage\nUn matin, le vent lui souffla : « Viens ! »\nLe pré\nEt Pipo s’envola.',
      claims: [],
    });
    expect(docText(emptyBookDoc()).text).toBe('');
  });
  it('lists its pictures and fonts once each', () => {
    expect(bookDocBlobs(doc(page.content[2]!, page.content[2]!))).toEqual([BLOB]);
    const caveat = { kind: 'builtin', key: 'caveat' } as const;
    const f = (font: typeof caveat) => t('x', { type: 'textStyle', attrs: { color: null, size: null, font } });
    expect(bookDocFonts(doc(p([f(caveat), f(caveat)])))).toEqual([caveat]);
    expect(bookDocFonts(page)).toEqual([]);
  });
  it('says its smallest size: a run’s own, else the document’s times its heading’s factor', () => {
    expect(minTextSize(page, 14)).toBe(14);
    expect(minTextSize(doc(page.content[0]!), 14)).toBeCloseTo(22.4);
    expect(minTextSize(doc(p([t('petit', styled(null, 8)), t('normal')])), 14)).toBe(8);
    expect(
      minTextSize(
        doc({ type: 'bulletList', content: [{ type: 'listItem', content: [p([t('x', styled(null, 9))])] }] }),
        14,
      ),
    ).toBe(9);
    expect(minTextSize(emptyBookDoc(), 14)).toBeNull();
  });
  it('maps its runs and captions (syntax.ts)', () => {
    const upper = mapBookInlines(
      page,
      xs => xs.map(x => (x.type === 'text' ? { ...x, text: x.text.toUpperCase() } : x)),
      c => `[${c}]`,
    );
    expect(docText(upper).text).toBe(
      'PIPO LE PETIT NUAGE\nUN MATIN, LE VENT LUI SOUFFLA : « VIENS ! »\n[Le pré]\nET PIPO S’ENVOLA.',
    );
    expect(mapBookInlines(page, xs => xs)).toEqual(page);
  });
});
