// A layer at a frame of its evolution (add-draw-motion task 3.3; spec « Évolution : ce qui évolue », « le bandeau et
// les étapes »): by the time, eased, exact on the steps, held around them (the same objects), every kind's fields,
// what switches, « Rebond » bounded; the recipe draws it (a « Fondu » twice, a « Machine à écrire » revealed).
import { describe, expect, it } from 'vitest';
import { colourParts } from '../colour.js';
import { estimateText } from '../geometry/bounds.js';
import { makeInk, makeShape, makeZone } from '../layers.js';
import type { DrawDocument, Layer, ShapeLayer, TextLayer } from '../types.js';
import { evolve, level, redRect, scoreText, top } from './motion-test-support.js';
import { drawnAt, drawnOfShown, layerAt, passageAt, poseAt, stepIndices, stillAt, trajectory } from './motion.js';
import { frameRecipe } from './recipe.js';

const at = (doc: DrawDocument, i: number) => layerAt(doc, top(doc), i);
const shapeAt = (doc: DrawDocument, i: number) => at(doc, i) as ShapeLayer;
const textAt = (doc: DrawDocument, i: number) => at(doc, i) as TextLayer;

/** « Un ballon qui traverse »: frames 1 → 20, on the « Fin » moved right, twice as big and blue. */
const balloon = (ease: 'linear' | 'out' = 'linear') =>
  level(20, (d, f) =>
    evolve(
      { ...makeShape(d, { shape: 'ellipse', w: 60, h: 80, strokeWidth: 0 }, { x: 100, y: 300 }), fill: '#ff0000ff' },
      [
        { frame: f[0], ease },
        { frame: f[19], edit: p => ({ ...p, t: { ...p.t, x: 600, scaleX: 2, scaleY: 2 }, fill: '#0000ffff' }) },
      ],
    ),
  );

describe('a layer between its steps', () => {
  it('Un ballon qui traverse: the « Début » before, the « Fin » at the end, on its way between, bigger and bluer', () => {
    const { doc } = balloon();
    const l = top(doc);
    expect(at(doc, 0)).toBe(l);
    expect(shapeAt(doc, 19).t).toMatchObject({ x: 600, scaleX: 2 });
    expect(shapeAt(doc, 19).fill).toBe('#0000ffff');
    const xs = Array.from({ length: 20 }, (_, i) => shapeAt(doc, i).t.x);
    const blues = Array.from({ length: 20 }, (_, i) => colourParts(shapeAt(doc, i).fill!).b);
    for (let i = 1; i < 20; i++) {
      expect(xs[i]).toBeGreaterThan(xs[i - 1]);
      expect(blues[i]).toBeGreaterThanOrEqual(blues[i - 1]);
    }
    expect(shapeAt(doc, 10).t.scaleX).toBeGreaterThan(1);
    expect(shapeAt(doc, 10).t.scaleX).toBeLessThan(2);
    expect(stepIndices(doc, l)).toEqual([0, 19]);
  });

  it('reads the progress by the time: a longer frame is a longer part of the way', () => {
    const { doc, f } = level(3, (d, ids) =>
      evolve(redRect(d), [{ frame: ids[0] }, { frame: ids[2], edit: p => ({ ...p, t: { ...p.t, x: 500 } }) }]),
    );
    const slow = {
      ...doc,
      timeline: { frames: doc.timeline!.frames.map((x, i) => (i === 1 ? { ...x, ms: 300 } : x)) },
    };
    expect(at(doc, 1).t.x).toBeCloseTo(300, 9);
    expect(at(slow, 1).t.x).toBeCloseTo(200, 9); // 100 ms of 400
    expect(passageAt(slow, top(slow), 1)).toMatchObject({ k: 0, step: -1 });
    expect(passageAt(slow, top(slow), 2)).toEqual({ k: 0, e: 1, step: 1 });
    expect(f).toHaveLength(3);
  });

  it('holds the steps’ states around them, the SAME objects, memoised per frame', () => {
    const { doc, f } = level(10, (d, ids) =>
      evolve(redRect(d), [{ frame: ids[3] }, { frame: ids[6], edit: p => ({ ...p, opacity: 0.5 }) }]),
    );
    const l = top(doc);
    expect(at(doc, 0)).toBe(l);
    expect(at(doc, 2)).toBe(l);
    expect(at(doc, 7)).toBe(at(doc, 6));
    expect(at(doc, 9)).toBe(at(doc, 6));
    expect(at(doc, 5)).toBe(at(doc, 5));
    expect(at(doc, 5)).not.toBe(at(doc, 4));
    expect(layerAt(doc, l, null)).toBe(l);
    expect(f).toHaveLength(10);
  });

  it('scales by the logarithm (twice as big halfway to four times), a different flip turns over like a card', () => {
    const { doc } = level(3, (d, f) =>
      evolve(redRect(d), [
        { frame: f[0] },
        { frame: f[2], edit: p => ({ ...p, t: { ...p.t, scaleX: 4, scaleY: 4 } }) },
      ]),
    );
    expect(at(doc, 1).t.scaleX).toBeCloseTo(2, 12);
    const card = level(5, (d, f) =>
      evolve(redRect(d), [{ frame: f[0] }, { frame: f[4], edit: p => ({ ...p, t: { ...p.t, flipX: true } }) }]),
    ).doc;
    expect(at(card, 1).t).toMatchObject({ scaleX: 0.5, flipX: false });
    expect(at(card, 2).t.scaleX).toBe(0.001);
    expect(at(card, 3).t).toMatchObject({ scaleX: 0.5, flipX: true });
  });

  it('Un demi-tour: 0° → 180° turns right clockwise, left anticlockwise', () => {
    const turn = (spin: 'cw' | 'ccw') =>
      level(3, (d, f) =>
        evolve(redRect(d), [
          { frame: f[0], spin },
          { frame: f[2], edit: p => ({ ...p, t: { ...p.t, rotation: 180 } }) },
        ]),
      ).doc;
    expect(at(turn('cw'), 1).t.rotation).toBeCloseTo(90, 9);
    expect(at(turn('ccw'), 1).t.rotation).toBeCloseTo(270, 9);
  });

  it('a shape: size, corners, paints mixed; its sides and joins switch at the middle; the ratio lock too', () => {
    const { doc } = level(5, (d, f) =>
      evolve({ ...makeShape(d, { shape: 'polygon', w: 100, h: 100, strokeWidth: 2, sides: 5 }, { x: 0, y: 0 }) }, [
        { frame: f[0] },
        {
          frame: f[4],
          edit: p => ({ ...p, w: 200, corner: 8, sides: 8, stroke: null, t: { ...p.t, lockRatio: true } }),
        },
      ]),
    );
    expect(shapeAt(doc, 1)).toMatchObject({ w: 125, corner: 2, sides: 5 });
    expect(shapeAt(doc, 1).t.lockRatio).toBe(false);
    expect(shapeAt(doc, 2)).toMatchObject({ w: 150, sides: 8 });
    expect(shapeAt(doc, 2).t.lockRatio).toBe(true);
    expect(shapeAt(doc, 2).stroke!.width).toBe(1); // an outline fading out to nothing
  });

  it('« Rebond » goes past the end, every field kept in what it allows', () => {
    const { doc } = level(21, (d, f) =>
      evolve(
        {
          ...makeShape(d, { shape: 'star', w: 100, h: 100, strokeWidth: 0, inner: 0.9 }, { x: 0, y: 0 }),
          opacity: 0.2,
        },
        [
          { frame: f[0], ease: 'back' },
          { frame: f[20], edit: p => ({ ...p, opacity: 1, w: 0, inner: 1 }) },
        ],
      ),
    );
    const states = Array.from({ length: 21 }, (_, i) => shapeAt(doc, i));
    expect(Math.max(...states.map(s => s.opacity))).toBe(1);
    expect(Math.min(...states.map(s => s.w))).toBe(0);
    expect(Math.max(...states.map(s => s.inner))).toBe(1);
  });

  it('« D’un coup » holds the « Début » until the « Fin »’s frame', () => {
    const { doc } = level(5, (d, f) =>
      evolve(redRect(d), [
        { frame: f[0], ease: 'hold' },
        { frame: f[4], edit: p => ({ ...p, t: { ...p.t, x: 900 } }) },
      ]),
    );
    expect(at(doc, 3)).toBe(top(doc));
    expect(at(doc, 4).t.x).toBe(900);
  });

  it('a shape turning into another sort is a vector of the same id between, its steps shapes', () => {
    const { doc } = level(3, (d, f) =>
      evolve(redRect(d), [{ frame: f[0] }, { frame: f[2], edit: p => ({ ...p, shape: 'star', sides: 5 }) }]),
    );
    const mid = at(doc, 1);
    expect(mid.kind).toBe('vector');
    expect(mid.id).toBe(top(doc).id);
    expect(at(doc, 2).kind).toBe('shape');
    expect(poseAt(doc, top(doc), 1).kind).toBe('shape');
  });

  it('a zone’s intensity, an ink’s placement only', () => {
    const { doc } = level(3, (d, f) =>
      evolve(makeZone(d, { shape: 'rect', w: 50, h: 50, mode: 'blur', amount: 4 }, { x: 0, y: 0 }), [
        { frame: f[0] },
        { frame: f[2], edit: p => ({ ...p, amount: 12 }) },
      ]),
    );
    expect(at(doc, 1)).toMatchObject({ amount: 8 });
    const ink = level(3, (d, f) =>
      evolve({ ...makeInk(d, { x: 0, y: 0 }), strokes: [] }, [
        { frame: f[0] },
        { frame: f[2], edit: p => ({ ...p, opacity: 0 }) },
      ]),
    ).doc;
    expect(at(ink, 1)).toMatchObject({ kind: 'ink', opacity: 0.5, strokes: [] });
  });

  it('Changer d’amorti: with « Ralentit » the trajectory’s points close up towards the « Fin »', () => {
    const { doc } = balloon('out');
    const path = trajectory(doc, top(doc));
    expect(path).toHaveLength(20);
    const gaps = path.slice(1).map((p, i) => p.x - path[i].x);
    for (let i = 1; i < gaps.length; i++) expect(gaps[i]).toBeLessThan(gaps[i - 1]);
  });
});

describe('a text between its steps', () => {
  const score = (mode: 'auto' | 'fade' = 'auto', end = 'Score : 100') =>
    level(20, (d, f) => {
      const t = scoreText(d);
      const grown = { ...t, text: end };
      const dw = estimateText(grown).w - estimateText(t).w;
      return evolve(t, [
        { frame: f[0], edit: p => ({ ...p, mode }) },
        { frame: f[19], edit: p => ({ ...p, text: end, t: { ...p.t, x: p.t.x + dw / 2 } }) },
      ]);
    }).doc;
  const left = (l: TextLayer) => l.t.x - estimateText(l).w / 2;

  it('Un score qui compte: the 11th of 20 frames shows 53, left-aligned where it reads from', () => {
    const doc = score();
    expect(textAt(doc, 10).text).toBe('Score : 53');
    for (let i = 0; i < 20; i++) expect(left(textAt(doc, i))).toBeCloseTo(left(textAt(doc, 0)), 9);
  });

  it('Écrire sans saut de ligne: the whole text laid out, its graphemes revealed', () => {
    const doc = score('auto', 'Score : 0 points');
    const d = drawnAt(doc, top(doc), 5);
    expect(d).toHaveLength(1);
    expect((d[0].layer as TextLayer).text).toBe('Score : 0 points');
    expect(d[0].reveal!.graphemes).toBeGreaterThan(9);
    expect(d[0].reveal!.graphemes).toBeLessThan(16);
    expect((stillAt(doc, top(doc), 5) as TextLayer).text).toBe('Score : 0 points'.slice(0, d[0].reveal!.graphemes));
    const step = frameRecipe(doc, doc.timeline!.frames[5].id)!.steps.at(-1)!;
    expect(step).toMatchObject({ kind: 'layer', reveal: { graphemes: d[0].reveal!.graphemes } });
  });

  it('« Fondu »: the two texts drawn over each other, their opacities crossed, each its own text', () => {
    const doc = score('fade');
    const d = drawnAt(doc, top(doc), 5).map(x => x.layer as TextLayer);
    expect(d.map(x => x.text)).toEqual(['Score : 0', 'Score : 100']);
    expect(d[0].opacity + d[1].opacity).toBeCloseTo(1, 9);
    expect(d[0].opacity).toBeGreaterThan(d[1].opacity);
    expect(frameRecipe(doc, doc.timeline!.frames[5].id)!.steps.filter(s => s.kind === 'layer')).toHaveLength(2);
    expect(textAt(doc, 5).opacity).toBe(1);
  });

  it('« Brouillage »: deterministic on a frame; as one still state, the nearer step’s text', () => {
    const doc = level(10, (d, f) =>
      evolve(scoreText(d, 'Chat'), [
        { frame: f[0], edit: p => ({ ...p, mode: 'scramble' }) },
        { frame: f[9], edit: p => ({ ...p, text: 'Hibou' }) },
      ]),
    ).doc;
    expect(textAt(doc, 3).text).toHaveLength(5);
    expect(textAt(doc, 3).text).toBe(textAt({ ...doc }, 3).text);
    expect((stillAt(doc, top(doc), 3) as TextLayer).text).toBe('Chat');
    expect((stillAt(doc, top(doc), 7) as TextLayer).text).toBe('Hibou');
  });
});

describe('what is drawn of a layer shown on a frame', () => {
  it('a « Machine à écrire »: the shown layer reveals its graphemes; a « Fondu »: two texts; else the layer itself', () => {
    const typed = level(20, (d, f) =>
      evolve(scoreText(d), [{ frame: f[0] }, { frame: f[19], edit: p => ({ ...p, text: 'Score : 0 points' }) }]),
    ).doc;
    expect(drawnOfShown(textAt(typed, 5))).toEqual(drawnAt(typed, top(typed), 5));
    expect(drawnOfShown(textAt(typed, 5))![0].reveal).not.toBeNull();
    const faded = level(20, (d, f) =>
      evolve(scoreText(d), [
        { frame: f[0], edit: p => ({ ...p, mode: 'fade' }) },
        { frame: f[19], edit: p => ({ ...p, text: 'Fin' }) },
      ]),
    ).doc;
    expect(drawnOfShown(textAt(faded, 5))).toHaveLength(2);
    expect(drawnOfShown(textAt(faded, 0))).toBeNull(); // a step: the layer itself
    expect(drawnOfShown(at(balloon().doc, 5))).toBeNull();
  });
});

describe('the recipe of an evolving frame', () => {
  it('draws each layer at its state', () => {
    const { doc } = balloon();
    const r = frameRecipe(doc, doc.timeline!.frames[10].id)!;
    const step = r.steps.at(-1)!;
    expect(step.kind === 'layer' && step.layer).toBe(at(doc, 10));
    const plain: Layer = doc.layers[0];
    expect(r.steps[0].kind).toBe(plain.kind === 'frames' ? 'cell' : 'layer');
  });
});
