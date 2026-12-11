// « Animer ce calque » on a « Machine à écrire » text cut inside its passage: the new steps at the span's bounds must
// hold what the frame showed there (its revealed graphemes, `stillAt`), so nothing moves on screen.
import { describe, expect, it } from 'vitest';
import { evolve, level, scoreText } from '../anim/motion-test-support.js';
import { levelRecipe, type RecipeStep } from '../anim/recipe.js';
import { estimateText } from '../geometry/bounds.js';
import { setSpan } from '../anim/still.js';
import { firstGraphemes } from '../anim/text-motion.js';
import { FULL_PROFILE } from '../profile.js';
import type { TextLayer } from '../types.js';
import { compose } from './comp.js';

/** The texts the steps paint, a revealing text cut to its first graphemes (compositions seen through). */
function shown(steps: RecipeStep[]): string[] {
  return steps.flatMap(s => {
    if (s.kind === 'comp') return shown(s.inner.steps);
    if (s.kind === 'layer' && s.layer.kind === 'text')
      return [s.reveal ? firstGraphemes(s.layer.text, s.reveal.graphemes) : s.layer.text];
    return [];
  });
}

describe('compose a typing text cut inside its passage', () => {
  it('shows at the span bounds what the parent showed there', () => {
    const { doc: d0, f } = level(12, (d, f) =>
      evolve(scoreText(d, 'Hello') as TextLayer, [
        { frame: f[1], ease: 'linear' },
        { frame: f[10], ease: 'linear', edit: p => ({ ...p, text: 'Hello world' }) },
      ]),
    );
    const id = d0.layers[1].id;
    const d = setSpan(d0, id, f.slice(4, 9));
    const before = [4, 8].map(i => shown(levelRecipe(d, i).steps));
    expect(before[0]).not.toEqual(['Hello world']); // the passage is mid-way there
    const r = compose(d, [id], [], FULL_PROFILE);
    if (!r.ok) throw new Error('refused');
    expect([4, 8].map(i => shown(levelRecipe(r.doc, i).steps))).toEqual(before);
  });
});

/** The text each step paints and the left edge of its first grapheme (single lines, unrotated, scale 1, through
 *  neutral compositions): where the typed graphemes are on the canvas. */
function placed(steps: RecipeStep[]): [string, number][] {
  return steps.flatMap((s): [string, number][] => {
    if (s.kind === 'comp') return placed(s.inner.steps);
    if (s.kind !== 'layer' || s.layer.kind !== 'text') return [];
    const l = s.layer;
    return [[s.reveal ? firstGraphemes(l.text, s.reveal.graphemes) : l.text, l.t.x - estimateText(l).w / 2]];
  });
}

describe('compose a typing or scrambling text cut inside its passage, any alignment', () => {
  for (const align of ['center', 'right'] as const)
    it(`${align}: the typed graphemes stay where the parent drew them at the span bounds`, () => {
      const { doc: d0, f } = level(12, (d, f) =>
        evolve({ ...(scoreText(d, 'Hello') as TextLayer), align }, [
          { frame: f[1], ease: 'linear' },
          { frame: f[10], ease: 'linear', edit: p => ({ ...p, text: 'Hello world' }) },
        ]),
      );
      const id = d0.layers[1].id;
      const d = setSpan(d0, id, f.slice(4, 9));
      const before = [4, 8].map(i => placed(levelRecipe(d, i).steps));
      const r = compose(d, [id], [], FULL_PROFILE);
      if (!r.ok) throw new Error('refused');
      const after = [4, 8].map(i => placed(levelRecipe(r.doc, i).steps));
      expect(after.map(a => a.map(([t]) => t))).toEqual(before.map(b => b.map(([t]) => t)));
      after.forEach((a, i) => expect(a[0][1]).toBeCloseTo(before[i][0][1], 6));
    });

  it('a « Brouillage » holds a step text at the span bounds, never characters drawn by chance', () => {
    const { doc: d0, f } = level(12, (d, f) =>
      evolve(scoreText(d, 'Bonjour') as TextLayer, [
        { frame: f[1], ease: 'linear' },
        { frame: f[10], ease: 'linear', edit: p => ({ ...p, text: 'Salut !', mode: 'scramble' }) },
      ]),
    );
    const id = d0.layers[1].id;
    const r = compose(setSpan(d0, id, f.slice(4, 9)), [id], [], FULL_PROFILE);
    if (!r.ok) throw new Error('refused');
    const comp = r.doc.layers.find(l => l.kind === 'comp');
    if (comp?.kind !== 'comp') throw new Error('no composition');
    const keys = comp.layers[0].motion!.keys;
    expect(keys.map(k => (k.pose.kind === 'text' ? k.pose.text : null))).toEqual(['Bonjour', 'Salut !']);
  });
});
