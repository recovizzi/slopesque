import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { FONT_KEYS } from './fonts.js';
import { checkMentions } from './mentions.js';
import {
  cardBlocks,
  checkDoc,
  docChars,
  docFonts,
  docLinks,
  docMedia,
  docSummary,
  docText,
  docTitle,
  renameEmojiInDoc,
} from './rich-doc-text.js';
import {
  RICH_DOC_LIMITS,
  emptyDoc,
  richDoc,
  type DocBlock,
  type DocInline,
  type DocText,
  type RichDoc,
} from './rich-doc.js';

const HUGO = '6c1f7a7e-6a3b-4e4c-9d7e-1b2c3d4e5f60';
const PIC = '0b7c6a1e-1111-4222-8333-944455566677';
const t = (text: string, ...marks: ('bold' | 'italic' | 'code')[]): DocText => ({
  type: 'text',
  text,
  marks: marks.map(type => ({ type })),
});
const p = (...content: DocInline[]): DocBlock => ({ type: 'paragraph', attrs: { align: null }, content });
const doc = (...content: RichDoc['content']): RichDoc => ({ v: 1, title: '', content });
const image = (caption: string | null = null) =>
  ({
    type: 'media',
    attrs: { kind: 'image', ref: PIC, gif: null, size: 'm', align: 'left', caption },
  }) as const;

const sample: RichDoc = {
  v: 1,
  title: 'Règles maison',
  content: [
    p(t('Pour qu’on arrête '), t('vraiment', 'bold'), t(' :ouf: '), {
      type: 'mention',
      attrs: { id: HUGO, label: 'Hugo' },
    }),
    { type: 'heading', attrs: { level: 1, align: null }, content: [t('Les enchères')] },
    {
      type: 'orderedList',
      attrs: { start: 1 },
      content: [{ type: 'listItem', content: [p(t('Petite'))] }],
    },
    image('La donne'),
    {
      type: 'taskList',
      content: [{ type: 'taskItem', attrs: { checked: true }, content: [p(t('Racheter un jeu'))] }],
    },
    { type: 'codeBlock', content: [t('Garde ×2\nGarde sans ×4')] },
    { type: 'horizontalRule' },
  ],
};

describe('richDoc schema', () => {
  it('accepts a document of every allowed block', () => {
    expect(richDoc.safeParse(sample).success).toBe(true);
    expect(richDoc.safeParse(emptyDoc()).success).toBe(true);
  });
  it('refuses an unknown node, mark or attribute', () => {
    expect(richDoc.safeParse(doc({ type: 'table', content: [] } as never)).success).toBe(false);
    expect(richDoc.safeParse(doc(p({ type: 'text', text: 'a', marks: [{ type: 'color' }] } as never))).success).toBe(
      false,
    );
    const extra = { type: 'heading', attrs: { level: 1, textAlign: 'center' }, content: [] };
    expect(richDoc.safeParse(doc(extra as never)).success).toBe(false);
    expect(richDoc.safeParse(doc({ type: 'heading', attrs: { level: 3 }, content: [] } as never)).success).toBe(false);
  });
  it('keeps a media at the root only, and a code block without marks', () => {
    const inQuote = { type: 'blockquote', content: [image()] };
    expect(richDoc.safeParse(doc(inQuote as never)).success).toBe(false);
    expect(richDoc.safeParse(doc({ type: 'codeBlock', content: [t('x', 'bold')] } as never)).success).toBe(false);
  });
  it('takes a run in a bundled font, never another one (T-161b)', () => {
    const font = (key: string) =>
      doc(p({ type: 'text', text: 'Titre', marks: [{ type: 'font', attrs: { key } }] } as DocText));
    for (const key of FONT_KEYS) expect(richDoc.safeParse(font(key)).success).toBe(true);
    expect(richDoc.safeParse(font('Comic Sans')).success).toBe(false);
    const styled: DocText = {
      type: 'text',
      text: 'x',
      marks: [
        ...(['bold', 'italic', 'underline', 'strike'] as const).map(type => ({ type })),
        { type: 'link', attrs: { href: 'https://a.fr' } },
        { type: 'font', attrs: { key: 'lora' } },
      ],
    };
    expect(richDoc.safeParse(doc(p(styled))).success).toBe(true);
    expect(docText(font('caveat')).text).toBe('Titre');
    expect(
      docFonts(
        doc(p(styled), p(styled, t('y')), { type: 'blockquote', content: [font('caveat').content[0] as DocBlock] }),
      ),
    ).toEqual(['lora', 'caveat']);
    expect(docFonts(sample)).toEqual([]);
  });
  it('can be fingerprinted (the protocol test)', () => {
    expect(() => z.toJSONSchema(richDoc, { unrepresentable: 'any', io: 'input' })).not.toThrow();
  });
});

describe('docText', () => {
  it('writes the title, then each block on its line, its mentions at their place', () => {
    const { text, claims } = docText(sample);
    expect(text).toBe(
      'Règles maison\nPour qu’on arrête vraiment :ouf: @Hugo\nLes enchères\nPetite\nLa donne\nRacheter un jeu\nGarde ×2\nGarde sans ×4',
    );
    expect(claims).toEqual([{ id: HUGO, at: text.indexOf('@Hugo') }]);
    // the server checks them back as a message's
    const kept = checkMentions(text, claims, new Map([[HUGO, 'Hugo']]));
    expect(kept).toEqual({ mentions: [{ id: HUGO, at: text.indexOf('@Hugo'), len: 5 }] });
  });
  it('gives a special mention as a special claim', () => {
    const d = doc(p({ type: 'mention', attrs: { id: 'everyone', label: 'everyone' } }));
    expect(docText(d).claims).toEqual([{ special: 'everyone', at: 0 }]);
  });
});

describe('cardBlocks', () => {
  const rule = { type: 'horizontalRule' } as const;
  const long = doc(image(), p(t('a')), rule, p(t('b')), p(t('c')), p(t('d')), p(t('e')));
  it('takes the first four blocks of text, no media, no separator', () => {
    expect(cardBlocks(long)).toEqual([p(t('a')), p(t('b')), p(t('c')), p(t('d'))]);
  });
  it('takes `max` at most, and none for a document of media only', () => {
    expect(cardBlocks(long, 2)).toEqual([p(t('a')), p(t('b'))]);
    expect(cardBlocks(doc(image()))).toEqual([]);
  });
});

describe('docLinks', () => {
  const link = (text: string, href: string): DocText => ({
    type: 'text',
    text,
    marks: [{ type: 'link', attrs: { href } }],
  });
  it('lists every link once, in its order, in lists and quotes too', () => {
    const quote: DocBlock = { type: 'blockquote', content: [p(link('b', 'https://b.fr'))] };
    const d = doc(p(link('a', 'https://a.fr'), t(' et '), link('a2', 'https://a.fr')), quote, p(t('rien')));
    expect(docLinks(d)).toEqual(['https://a.fr', 'https://b.fr']);
    expect(docLinks(doc(p(t('sans lien'))))).toEqual([]);
  });
});

describe('docChars, docMedia, docTitle, docSummary', () => {
  it('counts the text, the mentions and the captions, by code points; not the title nor the breaks', () => {
    // 'Pour qu’on arrête ' 18 + 'vraiment' 8 + ' :ouf: ' 7 + '@Hugo' 5 + 'Les enchères' 12 + 'Petite' 6
    // + 'La donne' 8 + 'Racheter un jeu' 15 + code 22
    expect(docChars(sample)).toBe(18 + 8 + 7 + 5 + 12 + 6 + 8 + 15 + 22);
    expect(docChars(doc(p(t('😀😀'), { type: 'hardBreak' }, t('a'))))).toBe(3);
  });
  it('lists the media', () => {
    expect(docMedia(sample).map(m => m.kind)).toEqual(['image']);
  });
  it('shows the title, else the first line, cut', () => {
    expect(docTitle(sample)).toBe('Règles maison');
    expect(docTitle({ ...sample, title: '  ' })).toBe('Pour qu’on arrête vraiment :ouf: @Hugo');
    expect(docTitle(doc(p(t('a'.repeat(200)))), 10)).toBe('aaaaaaaaa…');
    expect(docTitle(doc(image()))).toBe('Document sans titre');
  });
  it('says the characters and the media', () => {
    expect(docSummary(sample)).toBe('101 caractères · 1 image');
    const gifs = doc(p(t('a')), { type: 'media', attrs: { ...image().attrs, kind: 'sticker' } });
    expect(docSummary(gifs)).toBe('1 caractère · 1 sticker');
  });
});

describe('checkDoc', () => {
  it('accepts the sample', () => {
    expect(checkDoc(sample)).toBeNull();
  });
  it('refuses an empty document', () => {
    expect(checkDoc(emptyDoc())).toBe('Le document est vide.');
    expect(checkDoc(doc(image()))).toBeNull();
  });
  it('refuses more than 10 000 characters, accepts 10 000', () => {
    expect(checkDoc(doc(p(t('a'.repeat(RICH_DOC_LIMITS.chars)))))).toBeNull();
    expect(checkDoc(doc(p(t('a'.repeat(RICH_DOC_LIMITS.chars + 1)))))).toMatch(/^Le texte dépasse 10.000 caractères/);
  });
  it('refuses a 21st media, a 31st mention', () => {
    expect(checkDoc(doc(...Array.from({ length: 20 }, () => image())))).toBeNull();
    expect(checkDoc(doc(...Array.from({ length: 21 }, () => image())))).toBe('20 images au plus dans un document.');
    const m: DocInline = { type: 'mention', attrs: { id: HUGO, label: 'Hugo' } };
    expect(checkDoc(doc(p(...Array.from({ length: 31 }, () => m))))).toBe('30 mentions au plus dans un document.');
  });
  it('refuses a link that is not http(s)', () => {
    const link = (href: string) => doc(p({ type: 'text', text: 'ici', marks: [{ type: 'link', attrs: { href } }] }));
    expect(checkDoc(link('https://example.org/a'))).toBeNull();
    expect(checkDoc(link('javascript:alert(1)'))).toBe(
      'Lien refusé : seules les adresses http et https sont permises.',
    );
    expect(checkDoc(link('data:text/html,x'))).not.toBeNull();
  });
  it('refuses a media whose kind and reference disagree', () => {
    expect(checkDoc(doc({ type: 'media', attrs: { ...image().attrs, kind: 'gif' } }))).toBe(
      'Une image du document est invalide.',
    );
  });
  it('refuses lists nested deeper than 6 levels', () => {
    const nest = (n: number): DocBlock =>
      n === 0 ? p(t('x')) : { type: 'bulletList', content: [{ type: 'listItem', content: [p(t('x')), nest(n - 1)] }] };
    expect(checkDoc(doc(nest(6)))).toBeNull();
    expect(checkDoc(doc(nest(7)))).toMatch(/niveaux/);
  });
});

describe('renameEmojiInDoc', () => {
  it('rewrites the text, the title and the captions, not the code', () => {
    const d: RichDoc = {
      v: 1,
      title: 'Ouf :ouf:',
      content: [p(t('enfin :ouf:'), t(':ouf:', 'code')), image('pfff :ouf:')],
    };
    const r = renameEmojiInDoc(d, 'ouf', 'pfiou')!;
    expect(r.title).toBe('Ouf :pfiou:');
    expect(r.content[0]).toEqual(p(t('enfin :pfiou:'), t(':ouf:', 'code')));
    expect(r.content[1]).toMatchObject({ attrs: { caption: 'pfff :pfiou:' } });
    expect(renameEmojiInDoc(d, 'gg', 'bravo')).toBeNull();
  });
});
