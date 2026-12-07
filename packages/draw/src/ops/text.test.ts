import { describe, expect, it } from 'vitest';
import type { TextMeasure } from '../geometry/bounds.js';
import { anchoredTransform } from '../geometry/text.js';
import { makeText } from '../layers.js';
import { blank, plus } from '../test-support.js';
import type { DrawDocument, TextLayer } from '../types.js';
import { setLocked, setTransform } from './layers.js';
import { TEXT_MAX } from '../schema/parts.js';
import { editText, styleTexts } from './text.js';

const STYLE = { font: 'caveat', size: 40, weight: 400, italic: false, align: 'left' } as const;

function withText(text = 'Bonne nuit', at = { x: 200, y: 100 }): { doc: DrawDocument; id: string } {
  const d = blank();
  const l = makeText(d, { text, ...STYLE }, at);
  return { doc: plus(d, l), id: l.id };
}
const text = (d: DrawDocument, id: string) => d.layers.find(l => l.id === id) as TextLayer;
/** 10 px per character, 50 px per line. */
const measure: TextMeasure = l => ({ w: Math.max(...l.text.split('\n').map(s => s.length)) * 10, h: 50 });
const measureBySize: TextMeasure = l => ({ w: l.size * 5, h: l.size });

describe('editText', () => {
  it('writes the text again, and moves it where the writing left it', () => {
    const { doc, id } = withText();
    const next = editText(doc, id, { text: 'Bonne nuit Inès' }, { ...text(doc, id).t, x: 230, y: 100 });
    expect(text(next, id).text).toBe('Bonne nuit Inès');
    expect(text(next, id).t.x).toBe(230);
    expect(doc.layers[0]).not.toBe(next.layers[0]);
  });

  it('gives the same document when nothing changes; a locked text or another kind does not change', () => {
    const { doc, id } = withText();
    expect(editText(doc, id, { text: 'Bonne nuit', size: 40 })).toBe(doc);
    const locked = setLocked(doc, id, true);
    expect(editText(locked, id, { text: 'Autre' })).toBe(locked);
    expect(editText(doc, 'nobody', { text: 'Autre' })).toBe(doc);
  });

  it('cuts the text at the limit and keeps sizes and weights in range', () => {
    const { doc, id } = withText();
    const l = text(editText(doc, id, { text: 'a'.repeat(TEXT_MAX + 5), size: -3, weight: 740 }), id);
    expect(l.text).toHaveLength(TEXT_MAX);
    expect(l.size).toBe(1);
    expect(l.weight).toBe(700);
    expect(text(editText(doc, id, { size: Number.NaN }), id).size).toBe(40);
  });
});

describe('styleTexts', () => {
  it('keeps a left-aligned text’s left edge and top as its box grows', () => {
    const { doc, id } = withText();
    const next = styleTexts(doc, [id], { size: 80 }, measureBySize);
    const l = text(next, id);
    // 200 × 40 → 400 × 80: the centre moves by half the growth, right and down
    expect(l.size).toBe(80);
    expect(l.t.x).toBe(300);
    expect(l.t.y).toBe(120);
  });

  it('keeps a right-aligned text’s right edge, a centred one’s centre, through a rotation', () => {
    const start = withText();
    const id = start.id;
    let doc = styleTexts(start.doc, [id], { align: 'right' }, measureBySize);
    expect(text(doc, id).t).toEqual(text(start.doc, id).t); // a new alignment: the box stays
    doc = setTransform(doc, id, { rotation: 90 });
    const l = text(styleTexts(doc, [id], { size: 80 }, measureBySize), id);
    // local shift (−100, 20), turned by 90°: (−20, −100)
    expect(l.t.x).toBeCloseTo(180);
    expect(l.t.y).toBeCloseTo(0);
    const centred = styleTexts(start.doc, [id], { align: 'center' }, measureBySize);
    expect(text(styleTexts(centred, [id], { size: 80 }, measureBySize), id).t.x).toBe(200);
  });

  it('leaves other layers, locked texts and texts not chosen; the same document when nothing changes', () => {
    const a = withText();
    const b = makeText(a.doc, { text: 'Autre', ...STYLE }, { x: 0, y: 0 });
    const doc = setLocked(plus(a.doc, b), b.id, true);
    const next = styleTexts(doc, [a.id, b.id], { font: 'inter' }, measure);
    expect(text(next, a.id).font).toBe('inter');
    expect(next.layers[1]).toBe(doc.layers[1]);
    expect(styleTexts(doc, [a.id], { font: 'caveat' }, measure)).toBe(doc);
  });
});

describe('anchoredTransform', () => {
  it('moves the centre by the growth, scaled and flipped with the layer', () => {
    const { doc, id } = withText();
    const l = { ...text(doc, id), t: { ...text(doc, id).t, scaleX: 2, flipX: true } };
    const t = anchoredTransform(l, { w: 100, h: 50 }, { w: 120, h: 50 });
    expect(t.x).toBe(200 - 20); // +10 local, ×2, flipped
    expect(t.y).toBe(100);
  });
});
