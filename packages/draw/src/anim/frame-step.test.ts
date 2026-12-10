// A step put by an edit on a frame that is not a step (add-draw-motion decision 31; spec « Évolution : modifier entre
// deux étapes »): the step holds what the edit left, the steps already there do not change, the passage cut keeps its
// ease and shares its turns, before the « Début » / after the « Fin » a new one, 8 steps at most, several layers.
import { describe, expect, it } from 'vitest';
import { setOpacity, setTransform } from '../ops/layers.js';
import { recolour } from '../ops/paint.js';
import { moveNode } from '../ops/paths.js';
import type { DrawDocument, Ease, Id, Layer, MotionKey, Transform } from '../types.js';
import { frameView, settleFrameEdit, type StripScope } from './frame-edit.js';
import { putStep } from './frame-step.js';
import { evolve, hexagon, level, redRect, scoreText, top, vectorOf } from './motion-test-support.js';
import { layerAt, stepIndices, stillAt } from './motion.js';
import { reflectsStart } from './pose.js';

function edit(view: DrawDocument, index: number, op: (v: DrawDocument) => DrawDocument, turned: number | null = null) {
  const fv = frameView(view, index);
  return settleFrameEdit(view, fv, op(fv), { index, scope: 'frame' as StripScope, turned });
}
function settled(
  view: DrawDocument,
  index: number,
  op: (v: DrawDocument) => DrawDocument,
  turned: number | null = null,
) {
  const r = edit(view, index, op, turned);
  if (!r.ok) throw new Error(r.refusal.kind);
  return r.doc;
}
const id = (doc: DrawDocument) => top(doc).id;
const keys = (doc: DrawDocument, l: Layer = top(doc)) => doc.layers.find(x => x.id === l.id)!.motion!.keys;
const shown = (doc: DrawDocument, i: number, l: Layer = top(doc)) =>
  layerAt(
    doc,
    doc.layers.find(x => x.id === l.id)!,
    i,
  );
const close = (a: Transform, b: Transform, digits = 6) => {
  for (const k of ['x', 'y', 'rotation', 'scaleX', 'scaleY'] as const) expect(a[k]).toBeCloseTo(b[k], digits);
};
/** The steps' poses but the one at `skip` (the frames of the steps already there). */
const others = (ks: readonly MotionKey[], skip: Id) => ks.filter(k => k.frame !== skip).map(k => k.pose);

/** A balloon crossing from frame 1 to frame 20 (`ease`), bigger and turned a quarter at the « Fin ». */
const balloon = (ease: Ease = 'smooth') =>
  level(20, (d, f) =>
    evolve(redRect(d), [
      { frame: f[0], ease },
      { frame: f[19], edit: p => ({ ...p, t: { ...p.t, x: 700, scaleX: 2, scaleY: 2, rotation: 90 } }) },
    ]),
  );

describe('an edit between two steps puts a step there', () => {
  it('Une étape posée entre deux: moved 50 px down on frame 8; Début and Fin unchanged; the frame as left', () => {
    const { doc, f } = balloon();
    const was = shown(doc, 7);
    const next = settled(doc, 7, v => setTransform(v, id(v), { y: was.t.y + 50 }));
    expect(stepIndices(next, top(next))).toEqual([0, 7, 19]);
    expect(others(keys(next), f[7])).toEqual(keys(doc).map(k => k.pose));
    close(shown(next, 7).t, { ...was.t, y: was.t.y + 50 });
    expect(
      keys(next)
        .map(k => k.ease)
        .slice(0, 2),
    ).toEqual(['smooth', 'smooth']);
    expect(reflectsStart(top(next))).toBe(true);
  });

  it('with « Régulière », a step put with nothing changed leaves every frame where it was', () => {
    const { doc } = balloon('linear');
    const put = putStep(doc, top(doc), 7);
    if (!put || put === 'full') throw new Error('no step');
    const next = { ...doc, layers: doc.layers.map(l => (l === top(doc) ? { ...l, motion: put.motion } : l)) };
    for (let i = 0; i < 20; i++) close(shown(next, i).t, shown(doc, i).t, 9);
  });

  it('next to a step, on the first and the last frame after or before it', () => {
    const { doc } = balloon();
    const near = settled(doc, 1, v => setTransform(v, id(v), { y: 0 }));
    expect(stepIndices(near, top(near))).toEqual([0, 1, 19]);
    expect(shown(near, 1).t.y).toBe(0);
    const late = settled(doc, 18, v => setTransform(v, id(v), { y: 0 }));
    expect(stepIndices(late, top(late))).toEqual([0, 18, 19]);
    expect(keys(late)[2].pose).toEqual(keys(doc)[1].pose);
  });

  it('on a step itself, the step changes and none is added', () => {
    const { doc } = balloon();
    const next = settled(doc, 19, v => setTransform(v, id(v), { y: 0 }));
    expect(stepIndices(next, top(next))).toEqual([0, 19]);
  });

  it('Recolorer entre deux: the step green, the Début and the Fin red', () => {
    const { doc } = balloon();
    const next = settled(doc, 7, v => recolour(v, [id(v)], 'primary', '#00ff00ff'));
    expect(keys(next).map(k => (k.pose.kind === 'shape' ? k.pose.fill : null))).toEqual([
      '#ff0000ff',
      '#00ff00ff',
      '#ff0000ff',
    ]);
    const faded = settled(doc, 7, v => setOpacity(v, id(v), 0.3));
    expect(keys(faded).map(k => k.pose.opacity)).toEqual([1, 0.3, 1]);
  });

  it('a scale on the way: the step holds it, the frame shows it', () => {
    const { doc } = balloon();
    const t = { ...shown(doc, 9).t, scaleX: 3, scaleY: 3 };
    const next = settled(doc, 9, v => setTransform(v, id(v), t));
    close(shown(next, 9).t, t);
    expect(keys(next)[1].pose.t).toMatchObject({ scaleX: 3, scaleY: 3 });
  });
});

describe('the passage cut in two', () => {
  /** A wheel turning from 0° to 90° plus `turns` whole turns (`spin`), frames 1 to 11, « Régulière ». */
  const wheel = (spin: 'cw' | 'ccw', turns: number) =>
    level(11, (d, f) =>
      evolve(redRect(d), [
        { frame: f[0], spin, turns },
        { frame: f[10], edit: p => ({ ...p, t: { ...p.t, rotation: 90 } }) },
      ]),
    );

  it('its turns shared by the angle travelled, clockwise (2 turns + 90°: 1 turn + 45° each half)', () => {
    const { doc } = wheel('cw', 2);
    const next = settled(doc, 5, v => setTransform(v, id(v), { y: 0 }));
    const [a, b, c] = keys(next);
    expect(b.pose.t.rotation).toBeCloseTo(45);
    expect([a.spin, a.turns, b.spin, b.turns]).toEqual(['cw', 1, 'cw', 1]);
    for (const i of [2, 8]) expect(shown(next, i).t.rotation).toBeCloseTo(shown(doc, i).t.rotation, 6);
    expect(c.pose).toEqual(keys(doc)[1].pose);
  });

  it('anticlockwise (270° and a turn the other way: 315° each half, no whole turn left)', () => {
    const { doc } = wheel('ccw', 1);
    const next = settled(doc, 5, v => setTransform(v, id(v), { y: 0 }));
    const [a, b] = keys(next);
    expect(b.pose.t.rotation).toBeCloseTo(45); // 0 − 315 ≡ 45
    expect([a.spin, a.turns, b.spin, b.turns]).toEqual(['ccw', 0, 'ccw', 0]);
    for (const i of [1, 3, 7, 9]) expect(shown(next, i).t.rotation).toBeCloseTo(shown(doc, i).t.rotation, 6);
  });

  it('a rotation gesture there turns the new step: the half before travels more, the one after less', () => {
    const { doc } = wheel('cw', 0);
    const next = settled(doc, 5, v => setTransform(v, id(v), { rotation: 45 + 30 }), 30);
    const [a, b] = keys(next);
    expect(b.pose.t.rotation).toBeCloseTo(75);
    expect([a.spin, a.turns, b.spin, b.turns]).toEqual(['cw', 0, 'cw', 0]);
    const back = settled(doc, 5, v => setTransform(v, id(v), { rotation: 0 }), -405);
    expect(keys(back)[0]).toMatchObject({ spin: 'ccw', turns: 1 });
    expect(keys(back)[1].pose.t.rotation).toBeCloseTo(0);
  });
});

describe('before the Début, after the Fin', () => {
  /** A balloon visible on frames 1 to 10, its evolution from frame 4 to frame 7. */
  const short = () =>
    level(10, (d, f) =>
      evolve(redRect(d), [
        { frame: f[3], ease: 'out', spin: 'ccw' },
        { frame: f[6], edit: p => ({ ...p, t: { ...p.t, x: 400 } }) },
      ]),
    );

  it('Après la Fin: the frame becomes the Fin, the old Fin a step in the middle', () => {
    const { doc, f } = short();
    const next = settled(doc, 8, v => setTransform(v, id(v), { x: 450 }));
    expect(stepIndices(next, top(next))).toEqual([3, 6, 8]);
    expect(keys(next).map(k => k.pose.t.x)).toEqual([100, 400, 450]);
    expect(keys(next)[1]).toMatchObject({ ease: 'out', spin: 'ccw', turns: 0 });
    expect(shown(next, 9).t.x).toBe(450);
    expect(f).toHaveLength(10);
  });

  it('Avant le Début: the frame becomes the Début, the passage to the old one eased like it', () => {
    const { doc } = short();
    const next = settled(doc, 1, v => setTransform(v, id(v), { x: 20 }));
    expect(stepIndices(next, top(next))).toEqual([1, 3, 6]);
    expect(keys(next)[0]).toMatchObject({ ease: 'out', turns: 0 });
    expect(top(next).t.x).toBe(20);
    expect(reflectsStart(top(next))).toBe(true);
  });

  it('the layer’s span covers the new step', () => {
    const { doc, f } = short();
    const spanned = {
      ...doc,
      layers: doc.layers.map(l => (l === top(doc) ? { ...l, span: { from: f[2], to: f[8] } } : l)),
    };
    const next = settled(spanned, 8, v => setTransform(v, id(v), { x: 450 }));
    expect(top(next).span).toEqual({ from: f[2], to: f[8] });
  });
});

describe('limits and other kinds', () => {
  it('Huit étapes au plus: a ninth refused (`steps`), nothing changes', () => {
    const { doc } = level(20, (d, f) =>
      evolve(
        redRect(d),
        [0, 2, 4, 6, 8, 10, 12, 19].map(i => ({ frame: f[i] })),
      ),
    );
    expect(edit(doc, 15, v => setTransform(v, id(v), { y: 0 }))).toEqual({
      ok: false,
      refusal: { kind: 'steps', limit: 8 },
    });
    expect(edit(doc, 12, v => setTransform(v, id(v), { y: 0 })).ok).toBe(true);
  });

  it('a text that counts, moved on the way: the step holds the number shown there, at the place left', () => {
    const { doc } = level(21, (d, f) =>
      evolve(scoreText(d), [{ frame: f[0] }, { frame: f[20], edit: p => ({ ...p, text: 'Score : 1000' }) }]),
    );
    const was = shown(doc, 10);
    const next = settled(doc, 10, v => setTransform(v, id(v), { y: was.t.y + 30 }));
    const step = keys(next)[1].pose;
    expect(step.kind === 'text' && step.text).toBe(stillAt(doc, top(doc), 10).kind === 'text' && 'Score : 500');
    close(shown(next, 10).t, { ...was.t, y: was.t.y + 30 });
  });

  it('a vector growing, moved on the way: the step holds its paths there', () => {
    const { doc } = level(5, (d, f) =>
      evolve(vectorOf(d, [hexagon()]), [{ frame: f[0] }, { frame: f[4], edit: p => ({ ...p, opacity: 0.2 }) }]),
    );
    const next = settled(doc, 2, v => setTransform(v, id(v), { x: 0 }));
    expect(keys(next).map(k => k.pose.kind)).toEqual(['vector', 'vector', 'vector']);
    expect(keys(next)[1].pose).toMatchObject({ opacity: 0.6, t: { x: 0 } });
  });

  it('the Points tool on the way: every step a vector, the step holding the point moved', () => {
    const { doc } = balloon();
    const next = settled(doc, 7, v => moveNode(v, id(v), { item: id(v), sub: 0, node: 0 }, { x: -80, y: -40 }));
    expect(top(next).kind).toBe('vector');
    expect(keys(next).map(k => k.pose.kind)).toEqual(['vector', 'vector', 'vector']);
    const p = keys(next)[1].pose;
    expect(p.kind === 'vector' && p.items[0].subpaths[0].nodes[0].p).toEqual({ x: -80, y: -40 });
  });

  it('a shape between two sorts (a vector on the way) moved there: a vector step, every step a vector, no jump', () => {
    const { doc } = level(5, (d, f) =>
      evolve(redRect(d), [{ frame: f[0] }, { frame: f[4], edit: p => ({ ...p, shape: 'star', sides: 5 }) }]),
    );
    expect(top(frameView(doc, 2)).kind).toBe('vector');
    const next = settled(doc, 2, v => setTransform(v, id(v), { x: 0 }));
    expect(top(next).kind).toBe('vector');
    expect(stepIndices(next, top(next))).toEqual([0, 2, 4]);
    for (const i of [1, 3]) {
      const [a, b] = [shown(doc, i), shown(next, i)];
      if (a.kind !== 'vector' || b.kind !== 'vector') throw new Error('not a vector');
      const pts = (l: typeof a) => l.items[0].subpaths[0].nodes.map(n => [n.p.x, n.p.y]).flat();
      pts(b).forEach((v, j) => expect(v).toBeCloseTo(pts(a)[j], 6));
    }
  });
});

describe('several chosen layers', () => {
  /** A balloon and a star evolving together from frame 1 to 20. */
  const pair = (extra: number[] = []) =>
    level(
      20,
      (d, f) => evolve(redRect(d), [{ frame: f[0] }, { frame: f[19], edit: p => ({ ...p, t: { ...p.t, x: 700 } }) }]),
      (d, f) =>
        evolve({ ...redRect(d), id: 'star', shape: 'star' as const }, [
          ...[0, ...extra].map(i => ({ frame: f[i] })),
          { frame: f[19], edit: p => ({ ...p, t: { ...p.t, y: 500 } }) },
        ]),
    );
  const move = (v: DrawDocument) =>
    v.layers.reduce((d, l) => (l.motion ? setTransform(d, l.id, { y: l.t.y + 50 }) : d), v);

  it('Deux calques choisis: each gets its step there, as the gesture left it; their Débuts and Fins unchanged', () => {
    const { doc } = pair();
    const [a, b] = doc.layers.slice(-2);
    const next = settled(doc, 7, move);
    for (const l of [a, b]) {
      expect(
        stepIndices(
          next,
          next.layers.find(x => x.id === l.id)!,
        ),
      ).toEqual([0, 7, 19]);
      expect(others(keys(next, l), keys(next, l)[1].frame)).toEqual(l.motion!.keys.map(k => k.pose));
      expect(shown(next, 7, l).t.y).toBeCloseTo(shown(doc, 7, l).t.y + 50, 9);
    }
  });

  it('one of them with 8 steps: the whole edit refused', () => {
    const { doc } = pair([2, 4, 6, 9, 11, 13]);
    expect(edit(doc, 8, move)).toEqual({ ok: false, refusal: { kind: 'steps', limit: 8 } });
  });
});
