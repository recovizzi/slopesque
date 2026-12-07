import { describe, expect, it } from 'vitest';
import type { DocInline, RichDoc } from './rich-doc.js';
import { EMOJI_CODE, EMOJI_NAME, emojiCodes, isSpecialMention, mapDocInlines } from './syntax.js';

const t = (text: string): DocInline => ({ type: 'text', text, marks: [] });
const p = (...content: DocInline[]) => ({ type: 'paragraph' as const, attrs: { align: null }, content });
const cap = (caption: string | null) => ({
  type: 'media' as const,
  attrs: { kind: 'image' as const, ref: null, gif: null, size: 'm' as const, align: 'left' as const, caption },
});

describe('emoji names and codes', () => {
  it('reads 2 to 24 lower-case letters, digits and _', () => {
    for (const ok of ['ab', 'a_1', 'x'.repeat(24)]) expect(EMOJI_NAME.test(ok)).toBe(true);
    for (const no of ['a', 'x'.repeat(25), 'Ab', 'é!', 'a-b']) expect(EMOJI_NAME.test(no)).toBe(false);
  });
  it('finds each code, with a fresh expression each time', () => {
    expect([...'a :ouf: b :x: :pfiou:'.matchAll(emojiCodes())].map(m => m[1])).toEqual(['ouf', 'pfiou']);
    expect(emojiCodes()).not.toBe(emojiCodes());
    expect(EMOJI_CODE.exec(':ouf:')?.[1]).toBe('ouf');
    expect(EMOJI_CODE.test(':ouf: x')).toBe(false);
  });
});

describe('special mentions', () => {
  it('tells a word from a member', () => {
    expect(isSpecialMention('everyone')).toBe(true);
    expect(isSpecialMention('activity')).toBe(true);
    expect(isSpecialMention('0b0e6c6e-0000-4000-8000-000000000000')).toBe(false);
  });
});

describe('mapDocInlines', () => {
  const doc: RichDoc = {
    v: 1,
    title: 'T',
    content: [
      p(t('one')),
      { type: 'blockquote', content: [p(t('two'))] },
      { type: 'bulletList', content: [{ type: 'listItem', content: [p(t('three'))] }] },
      { type: 'taskList', content: [{ type: 'taskItem', attrs: { checked: false }, content: [p(t('four'))] }] },
      { type: 'codeBlock', content: [{ type: 'text', text: 'code', marks: [] }] },
      cap('legend'),
      {
        type: 'table',
        content: [
          {
            type: 'tableRow',
            content: [
              {
                type: 'tableCell',
                attrs: { colspan: 1, rowspan: 1, align: null, valign: null },
                content: [{ type: 'paragraph', content: [t('five')] }],
              },
            ],
          },
        ],
      },
    ],
  };
  it('visits the inlines and the captions in the document order, not the code nor the title', () => {
    const seen: string[] = [];
    const out = mapDocInlines(
      doc,
      xs => (
        xs.forEach(x => x.type === 'text' && seen.push(x.text)),
        xs.map(x => (x.type === 'text' ? t(x.text.toUpperCase()) : x))
      ),
      c => (seen.push(c), c.toUpperCase()),
    );
    expect(seen).toEqual(['one', 'two', 'three', 'four', 'legend', 'five']);
    expect(JSON.stringify(out)).toContain('FIVE');
    expect(JSON.stringify(out)).toContain('LEGEND');
    expect(JSON.stringify(out)).toContain('"code"');
    expect(out.title).toBe('T');
  });
  it('leaves the document alone with the identity', () => {
    expect(mapDocInlines(doc, xs => xs)).toEqual(doc);
  });
});
