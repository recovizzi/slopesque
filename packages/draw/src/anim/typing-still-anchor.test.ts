// A « Machine à écrire » text is drawn on a frame as its WHOLE text laid out, the graphemes still to come transparent
// (design.md § 5.4): a centred or right-aligned line shows its typed graphemes where the whole line puts them. Its
// still state on that frame (`stillAt`: what « Retirer l'évolution » keeps, what a step put there by a gesture holds,
// what « Mixer dans l'animation » stamps) must show those graphemes at the same place: nothing moves on screen.
import { describe, expect, it } from 'vitest';
import { estimateText } from '../geometry/bounds.js';
import { toCanvas } from '../geometry/matrix.js';
import { makeText } from '../layers.js';
import { stopMotion } from '../ops/motion.js';
import type { DrawDocument, TextLayer } from '../types.js';
import { drawnAt, layerAt, revealedText, stillAt } from './motion.js';
import { evolve, level, top } from './motion-test-support.js';
import { firstGraphemes } from './text-motion.js';

/** « Bonjour » typed into « Bonjour Léa ! » from frame 1 to frame 11, aligned `align`, unrotated at (400, 400). */
const typing = (align: TextLayer['align']) =>
  level(11, (d, f) =>
    evolve(
      makeText(d, { text: 'Bonjour', font: 'inter', size: 40, weight: 400, italic: false, align }, { x: 400, y: 400 }),
      [
        { frame: f[0], ease: 'linear' },
        { frame: f[10], ease: 'linear', edit: p => ({ ...p, text: 'Bonjour Léa !' }) },
      ],
    ),
  );

/** The left edge of a single-line text's box (unrotated, scale 1): where its first grapheme is drawn, whatever its
 *  alignment (the line fills its box). */
const typedLeft = (l: TextLayer): number => l.t.x - estimateText(l).w / 2;

/** What frame `i` shows: the whole text's line, its first graphemes painted; their left edge and their text. */
function shownOn(doc: DrawDocument, i: number) {
  const [d] = drawnAt(doc, top(doc), i);
  const l = d.layer as TextLayer;
  return { left: typedLeft(l), text: d.reveal ? firstGraphemes(l.text, d.reveal.graphemes) : l.text };
}

describe('a typing text held as one still state', () => {
  for (const align of ['left', 'center', 'right'] as const)
    it(`${align}: « Retirer l'évolution » mid-typing keeps the typed graphemes where they were`, () => {
      const { doc } = typing(align);
      const was = shownOn(doc, 8);
      expect(was.text).toBe('Bonjour Léa');
      const still = stillAt(doc, top(doc), 8) as TextLayer;
      expect(still.text).toBe(was.text);
      expect(typedLeft(still)).toBeCloseTo(was.left, 6);
      const next = stopMotion(doc, top(doc).id, 8);
      const kept = layerAt(next, top(next), 8) as TextLayer;
      expect([kept.text, typedLeft(kept)]).toEqual([was.text, expect.closeTo(was.left, 6)]);
    });
});

describe('revealedText keeps the line being typed in place', () => {
  const share = { left: 0, center: 0.5, right: 1 } as const;
  const width = (l: TextLayer, text = l.text) => estimateText({ ...l, text }).w;
  /** Where line `line` of `l` starts (unrotated, scale 1): the box's left edge plus its share of the room left. */
  const lineStart = (l: TextLayer, line: number) =>
    l.t.x - width(l) / 2 + share[l.align] * (width(l) - width(l, l.text.split('\n')[line]));
  const { doc } = level(2);
  const text = (align: TextLayer['align'], value: string) =>
    makeText(doc, { text: value, font: 'inter', size: 40, weight: 400, italic: false, align }, { x: 400, y: 400 });

  for (const align of ['left', 'center', 'right'] as const)
    it(`${align}: the second line of a two-line text starts where the whole text draws it, its top kept`, () => {
      const whole = text(align, 'Bonjour à tous\nLéa !');
      const shown = revealedText(whole, 'Bonjour à tous\nLé'.length);
      expect(shown.text).toBe('Bonjour à tous\nLé');
      expect(lineStart(shown, 1)).toBeCloseTo(lineStart(whole, 1), 6);
      const top = (l: TextLayer) => l.t.y - estimateText(l).h / 2;
      expect(top(shown)).toBeCloseTo(top(whole), 6);
    });

  it('a rotated, scaled centred line keeps its first grapheme on the canvas', () => {
    const flat = text('center', 'Bonjour Léa !');
    const whole: TextLayer = { ...flat, t: { ...flat.t, rotation: 30, scaleX: 2, scaleY: 2 } };
    const shown = revealedText(whole, 7);
    /** The top-left corner of the layer's box on the canvas: where its single line's first grapheme starts. */
    const start = (l: TextLayer) => toCanvas(l.t, { x: -width(l) / 2, y: -estimateText(l).h / 2 });
    const [a, b] = [start(shown), start(whole)];
    expect(a.x).toBeCloseTo(b.x, 6);
    expect(a.y).toBeCloseTo(b.y, 6);
  });
});
