// A text box's layout (spec draw-app « Texte et polices », the text box): its lines wrap at its width as Fabric's
// Textbox wraps them, a box resized re-wraps the text and never scales it, a full box shrinks the text by hundredths,
// its lines sit at the box's top, middle or bottom, and « Accepter la taille réduite » makes the fitted size the
// text's own, rounded down to the half point.
import { describe, expect, it } from 'vitest';
import { makeText } from '../layers.js';
import { setTransform } from '../ops/layers.js';
import { foldTextBox, keepFittedSize } from '../ops/text.js';
import { blank, plus } from '../test-support.js';
import type { TextBox, TextLayer } from '../types.js';
import type { TextMeasure } from './bounds.js';
import { layoutText, wrapLine, writtenLines } from './text-box.js';

/** 10 px per character at size 20 (linear in the size), a line 1.2 × the size. */
const measure: TextMeasure = l => {
  const lines = l.text.split('\n');
  return { w: (Math.max(...lines.map(s => s.length)) * l.size) / 2, h: lines.length * l.size * 1.2 };
};
const STYLE = { font: 'andika', size: 20, weight: 400, italic: false, align: 'left' } as const;
const boxed = (text: string, box: TextBox | null): TextLayer =>
  makeText(blank(), { text, ...STYLE }, { x: 0, y: 0 }, box);
const width = (s: string) => s.length * 10;

describe('wrapLine', () => {
  it('breaks before the word that would pass the width, dropping the one space it breaks at', () => {
    expect(wrapLine('il était une fois', 80, width)).toEqual(['il était', 'une fois']);
    expect(wrapLine('il était une fois', 1000, width)).toEqual(['il était une fois']);
  });

  it('leaves a word wider than the box whole, and keeps the other spaces', () => {
    expect(wrapLine('abracadabra oui', 50, width)).toEqual(['abracadabra', 'oui']);
    expect(wrapLine('a  b', 25, width)).toEqual(['a ', 'b']);
    expect(wrapLine('', 50, width)).toEqual(['']);
  });

  it('gives slices of the line: joined with the dropped spaces, the line again', () => {
    const line = 'le petit\tchat dort sous la lune';
    const pieces = wrapLine(line, 90, width);
    expect(pieces.length).toBeGreaterThan(1);
    expect(pieces.join(' ').length).toBe(line.length);
  });
});

describe('layoutText', () => {
  it('a point text: its lines as written, scale 1', () => {
    expect(layoutText(boxed('Bonne\nnuit', null), measure)).toEqual({ lines: ['Bonne', 'nuit'], scale: 1, top: 0 });
    expect(writtenLines('a\r\nb')).toEqual(['a', 'b']);
  });

  it('a box wraps its lines at its width, at scale 1 while they hold', () => {
    const l = boxed('il était une fois', { w: 100, h: 200, valign: 'top' });
    expect(layoutText(l, measure)).toEqual({ lines: ['il était', 'une fois'], scale: 1, top: 0 });
  });

  it('a wider box re-wraps the text, its size the same', () => {
    const narrow = layoutText(boxed('il était une fois', { w: 100, h: 200, valign: 'top' }), measure);
    const wide = layoutText(boxed('il était une fois', { w: 200, h: 200, valign: 'top' }), measure);
    expect(wide).toEqual({ lines: ['il était une fois'], scale: 1, top: 0 });
    expect(narrow.scale).toBe(wide.scale);
  });

  it('a full box shrinks the text, by hundredths, until its lines hold in its height', () => {
    const l = boxed('il était une fois un petit chat', { w: 100, h: 50, valign: 'top' });
    const { lines, scale } = layoutText(l, measure);
    expect(scale).toBeLessThan(1);
    expect(Math.round(scale * 100)).toBe(scale * 100);
    expect(lines.length * 20 * scale * 1.2).toBeLessThanOrEqual(50.5);
    // one hundredth more and it would not hold
    const more = scale + 0.01;
    const wrapped = writtenLines(l.text).flatMap(s => wrapLine(s, 100 / more, width));
    expect(wrapped.length * 20 * more * 1.2).toBeGreaterThan(50.5);
  });

  it('shrinks a word wider than the box until it holds in its width', () => {
    const { scale } = layoutText(boxed('abracadabra', { w: 55, h: 500, valign: 'top' }), measure);
    expect(110 * scale).toBeLessThanOrEqual(55.5);
    expect(scale).toBe(0.5);
  });

  it('stops at 5 %', () => {
    expect(layoutText(boxed('x'.repeat(400), { w: 10, h: 10, valign: 'top' }), measure).scale).toBe(0.05);
  });

  it('its lines at the top, the middle or the bottom of the room the box leaves', () => {
    const at = (valign: 'top' | 'center' | 'bottom') =>
      layoutText(boxed('oui', { w: 100, h: 50, valign }), measure).top;
    expect([at('top'), at('center'), at('bottom')]).toEqual([0, 13, 26]);
    expect(layoutText(boxed('x'.repeat(400), { w: 10, h: 10, valign: 'bottom' }), measure).top).toBeGreaterThanOrEqual(
      0,
    );
  });

  it('an empty box holds', () => {
    expect(layoutText(boxed('', { w: 10, h: 10, valign: 'top' }), measure)).toEqual({ lines: [''], scale: 1, top: 0 });
  });
});

describe('the box resized and the size kept', () => {
  it('a gesture scale goes into the box: the text wraps again, its size stays', () => {
    const d = blank();
    const l = makeText(d, { text: 'il était une fois', ...STYLE }, { x: 50, y: 50 }, { w: 100, h: 200, valign: 'top' });
    const doc = setTransform(plus(d, l), l.id, { scaleX: 2, scaleY: 0.5 });
    const after = doc.layers[0] as TextLayer;
    expect(after.box).toEqual({ w: 200, h: 100, valign: 'top' });
    expect(after.t.scaleX).toBe(1);
    expect(after.t.scaleY).toBe(1);
    expect(after.size).toBe(20);
    expect(layoutText(after, measure).lines).toEqual(['il était une fois']);
  });

  it('a point text keeps its scale', () => {
    const l = { ...boxed('Bonne nuit', null), t: { ...boxed('', null).t, scaleX: 2 } };
    expect(foldTextBox(l)).toBe(l);
  });

  it('« Accepter la taille réduite »: the fitted size, down to the half point, the text’s; it then holds at scale 1', () => {
    const d = blank();
    const l = makeText(
      d,
      { text: 'il était une fois un petit chat', ...STYLE },
      { x: 0, y: 0 },
      { w: 100, h: 50, valign: 'top' },
    );
    const doc = plus(d, l);
    const { scale } = layoutText(l, measure);
    const o = { pxPerPt: 2, measure };
    const next = keepFittedSize(doc, [l.id], o);
    const after = next.layers[0] as TextLayer;
    expect(after.size).toBe((Math.floor(((20 * scale) / 2) * 2) / 2) * 2);
    expect(after.size).toBeLessThanOrEqual(20 * scale);
    expect(layoutText(after, measure).scale).toBe(1);
    expect(keepFittedSize(next, [l.id], o)).toBe(next);
  });

  it('leaves a box that holds, a point text and a locked text as they are', () => {
    const d = blank();
    const holds = makeText(d, { text: 'oui', ...STYLE }, { x: 0, y: 0 }, { w: 100, h: 50, valign: 'top' });
    const point = makeText(d, { text: 'x'.repeat(50), ...STYLE }, { x: 0, y: 0 });
    const locked = {
      ...makeText(d, { text: 'x'.repeat(50), ...STYLE }, { x: 0, y: 0 }, { w: 10, h: 10, valign: 'top' }),
      locked: true,
    };
    const doc = plus(plus(plus(d, holds), point), locked);
    expect(keepFittedSize(doc, [holds.id, point.id, locked.id], { pxPerPt: 2, measure })).toBe(doc);
  });
});
