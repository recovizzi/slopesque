// The memos of the evolution, of the recipes and of the frame views key on the text measure: a state computed with
// the estimate is never given for a measured one, so the same calls in any order give the same states (a « Compteur »
// anchored by its measured width whether the thumbnails, which estimate, asked first or not). A measure whose answers
// change (a font came) is given as a new function (the web's `currentMeasure`): the memo keys on the function.
import { describe, expect, it } from 'vitest';
import type { TextMeasure } from '../geometry/bounds.js';
import type { DrawDocument, TextLayer } from '../types.js';
import { frameView } from './frame-edit.js';
import { evolve, level, scoreText, top } from './motion-test-support.js';
import { drawnAt, layerAt, stillAt } from './motion.js';
import { frameRecipe, levelRecipe } from './recipe.js';

/** A measure wider than the estimate: each character 30 px. */
const wide: TextMeasure = l => ({ w: l.text.length * 30, h: l.size * 1.2 });

/** « Score : 0 » counting up to « Score : 1000 » over 20 frames, left-aligned. */
const counting = () =>
  level(20, (d, f) =>
    evolve(scoreText(d), [{ frame: f[0] }, { frame: f[19], edit: p => ({ ...p, text: 'Score : 1000' }) }]),
  ).doc;
/** « Score : 0 » typed out to « Score : 0 points » over 20 frames. */
const typing = () =>
  level(20, (d, f) =>
    evolve(scoreText(d), [{ frame: f[0] }, { frame: f[19], edit: p => ({ ...p, text: 'Score : 0 points' }) }]),
  ).doc;

const recipeX = (doc: DrawDocument, i: number, measure?: TextMeasure) => {
  const step = levelRecipe(doc, i, { measure }).steps.at(-1)!;
  return step.kind === 'layer' ? step.layer.t.x : NaN;
};

describe('the memos key on the measure', () => {
  it('a counting text: the measured state is the same whether the estimate was asked first or not', () => {
    const measuredFirst = counting();
    const a = (layerAt(measuredFirst, top(measuredFirst), 5, { measure: wide }) as TextLayer).t.x;
    const estimatedFirst = counting();
    const estimate = (layerAt(estimatedFirst, top(estimatedFirst), 5) as TextLayer).t.x;
    const b = (layerAt(estimatedFirst, top(estimatedFirst), 5, { measure: wide }) as TextLayer).t.x;
    expect(b).toBe(a);
    expect(estimate).not.toBe(a); // the two measures do differ there
    expect((layerAt(estimatedFirst, top(estimatedFirst), 5) as TextLayer).t.x).toBe(estimate);
  });

  it('the recipe, in both orders', () => {
    const one = counting();
    const measured = recipeX(one, 5, wide);
    const other = counting();
    const id = other.timeline!.frames[5].id;
    frameRecipe(other, id); // the thumbnails' signature: no measure
    expect(recipeX(other, 5, wide)).toBe(measured);
    expect(recipeX(other, 5)).not.toBe(measured);
  });

  it('the frame view, in both orders', () => {
    const one = counting();
    const measured = (top(frameView(one, 5, { measure: wide })) as TextLayer).t.x;
    const other = counting();
    frameView(other, 5);
    expect((top(frameView(other, 5, { measure: wide })) as TextLayer).t.x).toBe(measured);
  });

  it('a measure whose answers changed, given as a new function, gives the new state; the old one its old state', () => {
    const doc = counting();
    let ready = false;
    const font: TextMeasure = l => (ready ? wide(l) : { w: l.text.length * 10, h: l.size * 1.2 });
    const before = (layerAt(doc, top(doc), 5, { measure: font }) as TextLayer).t.x;
    ready = true; // the font came: the same function answers otherwise
    const after: TextMeasure = l => font(l);
    const x = (layerAt(doc, top(doc), 5, { measure: after }) as TextLayer).t.x;
    expect(x).not.toBe(before);
    const fresh = counting();
    expect(x).toBe((layerAt(fresh, top(fresh), 5, { measure: wide }) as TextLayer).t.x);
    expect((layerAt(doc, top(doc), 5, { measure: font }) as TextLayer).t.x).toBe(before); // memoised by the function
    expect((top(frameView(doc, 5, { measure: after })) as TextLayer).t.x).toBe(x);
    expect(recipeX(doc, 5, after)).toBe(x);
  });

  it('the held frames stay the same objects for every measure (the thumbnails’ cache, the grouping of a mix)', () => {
    const doc = counting();
    expect(layerAt(doc, top(doc), 19, { measure: wide })).toBe(layerAt(doc, top(doc), 19));
    expect(layerAt(doc, top(doc), 0, { measure: wide })).toBe(top(doc));
  });

  it('a typing text: what is drawn and its still state follow the measure asked', () => {
    const doc = typing();
    const estimated = stillAt(doc, top(doc), 5) as TextLayer;
    const measured = stillAt(doc, top(doc), 5, { measure: wide }) as TextLayer;
    expect(measured.text).toBe(estimated.text);
    expect(measured.t.x).not.toBe(estimated.t.x);
    expect(drawnAt(doc, top(doc), 5, { measure: wide })).toBe(drawnAt(doc, top(doc), 5, { measure: wide }));
  });
});
