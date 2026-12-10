// Editing a frame of an evolution (add-draw-motion task 3.8; spec « Évolution : modifier entre deux étapes »): the
// frame view, then the result settled — on a step, to that step; with the scope « Toutes », on any frame, the whole
// motion moved, scaled, flipped and turned so that NO FRAME JUMPS; what does not evolve on every frame. A step put on
// another frame: frame-step.test.ts.
import { describe, expect, it } from 'vitest';
import { duplicateLayers, renameLayer, setOpacity, setTransform } from '../ops/layers.js';
import { recolour } from '../ops/paint.js';
import { moveNode } from '../ops/paths.js';
import { setPassage } from '../ops/motion.js';
import { FULL_PROFILE } from '../profile.js';
import type { DrawDocument, ShapeLayer, Transform } from '../types.js';
import { frameView, settleFrameEdit, type StripScope } from './frame-edit.js';
import { evolve, hexagon, level, redRect, scoreText, top, vectorOf } from './motion-test-support.js';
import { layerAt, passageAt, stepIndices } from './motion.js';
import { reflectsStart } from './pose.js';

function edit(
  view: DrawDocument,
  index: number,
  op: (v: DrawDocument) => DrawDocument,
  scope: StripScope = 'frame',
  turned: number | null = null,
) {
  const fv = frameView(view, index);
  return settleFrameEdit(view, op(fv), { index, scope, turned });
}
function settled(
  view: DrawDocument,
  index: number,
  op: (v: DrawDocument) => DrawDocument,
  scope: StripScope = 'frame',
  turned: number | null = null,
) {
  const r = edit(view, index, op, scope, turned);
  if (!r.ok) throw new Error(r.refusal.kind);
  return r.doc;
}
const id = (doc: DrawDocument) => top(doc).id;
const keys = (doc: DrawDocument) => top(doc).motion!.keys;
const shown = (doc: DrawDocument, i: number) => layerAt(doc, top(doc), i);
const close = (a: Transform, b: Transform) => {
  for (const k of ['x', 'y', 'rotation', 'scaleX', 'scaleY'] as const) expect(a[k]).toBeCloseTo(b[k], 6);
  expect([a.flipX, a.flipY]).toEqual([b.flipX, b.flipY]);
};

/** A balloon crossing from frame 1 to frame 20 (Douce), bigger and turned at the « Fin ». */
const balloon = () =>
  level(20, (d, f) =>
    evolve(redRect(d), [
      { frame: f[0], ease: 'smooth' },
      { frame: f[19], edit: p => ({ ...p, t: { ...p.t, x: 700, scaleX: 2, scaleY: 2, rotation: 90 } }) },
    ]),
  );

describe('the frame view', () => {
  it('materialises each evolving layer on the frame, the same view for the same frame', () => {
    const { doc } = balloon();
    const v = frameView(doc, 7);
    expect(v).toBe(frameView(doc, 7));
    expect(top(v)).toBe(shown(doc, 7));
    expect(top(v).motion).toBe(top(doc).motion);
    expect(frameView(doc, 0)).toBe(doc); // on the « Début », the layer is itself
    expect(frameView(doc, null)).toBe(doc);
  });

  it('gives the level back when nothing changed, and a materialised layer left alone is the document’s', () => {
    const { doc } = balloon();
    expect(settled(doc, 7, v => v)).toBe(doc);
    const renamed = settled(doc, 7, v => renameLayer(v, v.layers[0].id, 'Fond'));
    expect(renamed.layers[1]).toBe(doc.layers[1]);
  });

  it('on the « Début » the view is the level itself, and a move there still goes to the Début: every frame from it', () => {
    const { doc } = balloon();
    expect(frameView(doc, 0)).toBe(doc);
    const y = top(doc).t.y;
    const next = settled(doc, 0, v => setTransform(v, id(v), { y: y + 60 }));
    expect(keys(next).map(k => k.pose.t.y)).toEqual([y + 60, y]);
    expect(keys(next).map(k => k.pose.t.x)).toEqual([100, 700]);
    expect(top(next).t.y).toBe(y + 60);
    expect(shown(next, 10).t.y).toBeGreaterThan(y);
    expect(shown(next, 10).t.y).toBeLessThan(y + 60);
    expect(reflectsStart(top(next))).toBe(true);
  });

  it('a level where nothing evolves takes the result as it is', () => {
    const { doc } = level(10, d => redRect(d));
    const moved = setTransform(doc, id(doc), { y: 0 });
    const r = settleFrameEdit(doc, moved, { index: 3, scope: 'frame', turned: null });
    expect(r.ok && r.doc).toBe(moved);
  });
});

describe('with « Toutes », on a frame that is not a step', () => {
  it('Décaler tout le mouvement: moved, bigger, turned on frame 8; the steps follow; frames 7 and 9 without a jump', () => {
    const { doc } = balloon();
    const before = shown(doc, 7);
    const after = {
      ...before.t,
      y: before.t.y + 50,
      scaleX: before.t.scaleX * 1.5,
      scaleY: before.t.scaleY * 1.5,
      rotation: before.t.rotation + 20,
    };
    const next = settled(doc, 7, v => setTransform(v, id(v), after), 'all', 20);
    close(shown(next, 7).t, { ...after, rotation: (after.rotation + 360) % 360 });
    const [a, b] = keys(next);
    expect(a.pose.t).toMatchObject({ x: 100, y: 150, scaleX: 1.5, rotation: 20 });
    expect(b.pose.t).toMatchObject({ x: 700, y: 150, scaleX: 3, rotation: 110 });
    for (const i of [6, 8]) {
      const was = shown(doc, i).t;
      close(shown(next, i).t, {
        ...was,
        y: was.y + 50,
        scaleX: was.scaleX * 1.5,
        scaleY: was.scaleY * 1.5,
        rotation: was.rotation + 20,
      });
    }
    expect(reflectsStart(top(next))).toBe(true);
    expect(passageAt(next, top(next), 7)).toMatchObject({ k: 0 });
  });

  it('a flip on the way flips every step; the frame shows what the gesture left', () => {
    const { doc } = balloon();
    const t = { ...shown(doc, 5).t, flipX: true };
    const next = settled(doc, 5, v => setTransform(v, id(v), t), 'all');
    close(shown(next, 5).t, t);
    expect(keys(next).map(k => k.pose.t.flipX)).toEqual([true, true]);
  });

  it('before the « Début » and after the « Fin » too: the whole motion moves', () => {
    const { doc, f } = level(10, (d, ids) =>
      evolve(redRect(d), [{ frame: ids[3] }, { frame: ids[6], edit: p => ({ ...p, t: { ...p.t, x: 400 } }) }]),
    );
    const next = settled(doc, 8, v => setTransform(v, id(v), { x: 450 }), 'all');
    expect(keys(next).map(k => k.pose.t.x)).toEqual([150, 450]);
    expect(f).toHaveLength(10);
  });

  it('Recolorer entre deux with « Toutes »: every step green, no step added, the way kept', () => {
    const { doc } = balloon();
    const next = settled(doc, 7, v => recolour(v, [id(v)], 'primary', '#00ff00ff'), 'all');
    expect(keys(next).map(k => (k.pose.kind === 'shape' ? k.pose.fill : null))).toEqual(['#00ff00ff', '#00ff00ff']);
    expect(keys(next).map(k => k.pose.t.x)).toEqual([100, 700]);
    expect(stepIndices(next, top(next))).toEqual([0, 19]);
  });

  it('what does not evolve changes on every frame (a name, a mask)', () => {
    const { doc } = balloon();
    const next = settled(doc, 7, v => renameLayer(v, id(v), 'Ballon'));
    expect(top(next)).toMatchObject({ name: 'Ballon', t: top(doc).t });
    expect(top(next).motion).toBe(top(doc).motion);
    const mask = [{ op: 'erase' as const, pts: [0, 0, 5, 5], size: 4, hardness: 1 }];
    const masked = settled(doc, 7, v => ({ ...v, layers: v.layers.map(l => (l.id === id(v) ? { ...l, mask } : l)) }));
    expect(top(masked).mask).toBe(mask);
    expect(top(masked).t).toEqual(top(doc).t);
  });

  it('a text that counts, scaled on the way: the frame keeps exactly where the gesture left it', () => {
    const { doc } = level(20, (d, f) =>
      evolve(scoreText(d), [
        { frame: f[0] },
        { frame: f[19], edit: p => ({ ...p, text: 'Score : 1000', t: { ...p.t, x: 400 } }) },
      ]),
    );
    const t = { ...shown(doc, 10).t, scaleX: 2, scaleY: 2 };
    const next = settled(doc, 10, v => setTransform(v, id(v), t), 'all');
    close(shown(next, 10).t, t);
  });

  it('a duplicate of an evolving layer made on the way evolves the same', () => {
    const { doc } = balloon();
    const next = settled(doc, 7, v => {
      const r = duplicateLayers(v, [id(v)], FULL_PROFILE);
      if (!r.ok) throw new Error('refused');
      return r.doc;
    });
    expect(reflectsStart(top(next))).toBe(true);
    close(shown(next, 7).t, shown(doc, 7).t);
  });
});

describe('on a step', () => {
  it('a change goes to that step only (scope Image or Sélection)', () => {
    const { doc } = balloon();
    const next = settled(doc, 19, v => recolour(v, [id(v)], 'primary', '#00ff00ff'), 'selection');
    expect(keys(next)[1].pose).toMatchObject({ fill: '#00ff00ff' });
    expect(keys(next)[0].pose).toMatchObject({ fill: '#ff0000ff' });
    expect((top(next) as ShapeLayer).fill).toBe('#ff0000ff');
    const start = settled(doc, 0, v => setOpacity(v, id(v), 0.4));
    expect(top(start).opacity).toBe(0.4);
    expect(keys(start)[1].pose.opacity).toBe(1);
  });

  it('Recolorer toute l’évolution: with « Toutes », every step green, the positions keeping their way', () => {
    const { doc } = balloon();
    const next = settled(doc, 19, v => recolour(v, [id(v)], 'primary', '#00ff00ff'), 'all');
    expect(keys(next).map(k => (k.pose.kind === 'shape' ? k.pose.fill : null))).toEqual(['#00ff00ff', '#00ff00ff']);
    expect(keys(next).map(k => k.pose.t.x)).toEqual([100, 700]);
    // « Toutes » with a move: the whole motion moves
    const moved = settled(doc, 19, v => setTransform(v, id(v), { y: 0 }), 'all');
    expect(keys(moved).map(k => k.pose.t.y)).toEqual([0, 0]);
  });

  it('Tourner la Fin vers la gauche: the passage becomes anticlockwise; more than a turn adds turns', () => {
    const { doc, f } = level(10, (d, ids) => evolve(redRect(d), [{ frame: ids[0] }, { frame: ids[9] }]));
    const left = settled(doc, 9, v => setTransform(v, id(v), { rotation: 315 }), 'frame', -45);
    expect(keys(left)[0]).toMatchObject({ spin: 'ccw', turns: 0 });
    expect(keys(left)[1].pose.t.rotation).toBe(315);
    const more = settled(doc, 9, v => setTransform(v, id(v), { rotation: 90 }), 'frame', 450);
    expect(keys(more)[0]).toMatchObject({ spin: 'cw', turns: 1 });
    // a typed angle without a gesture: the nearer way
    const typed = settled(doc, 9, v => setTransform(v, id(v), { rotation: 270 }));
    expect(keys(typed)[0]).toMatchObject({ spin: 'ccw', turns: 0 });
    expect(f).toHaveLength(10);
  });

  it('a shape edited with the Points tool on a step becomes a vector at every step', () => {
    const { doc } = balloon();
    const next = settled(doc, 19, v => moveNode(v, id(v), { item: id(v), sub: 0, node: 0 }, { x: -80, y: -40 }));
    expect(top(next).kind).toBe('vector');
    expect(keys(next).map(k => k.pose.kind)).toEqual(['vector', 'vector']);
    const [a, b] = keys(next).map(k => (k.pose.kind === 'vector' ? k.pose.items[0].subpaths[0].nodes[0].p : null));
    expect(a).not.toEqual(b);
    expect(b).toEqual({ x: -80, y: -40 });
    expect(reflectsStart(top(next))).toBe(true);
  });

  it('Tirer un point with « Toutes »: a vector’s path recoloured at every step, each step its own points', () => {
    const { doc } = level(5, (d, f) =>
      evolve(vectorOf(d, [hexagon()]), [
        { frame: f[0] },
        {
          frame: f[4],
          edit: p =>
            p.kind === 'vector'
              ? {
                  ...p,
                  items: [
                    {
                      ...p.items[0],
                      subpaths: [
                        {
                          ...p.items[0].subpaths[0],
                          closed: true,
                          nodes: p.items[0].subpaths[0].nodes.map(n => ({ ...n, p: { x: n.p.x * 2, y: n.p.y } })),
                        },
                      ],
                    },
                  ],
                }
              : p,
        },
      ]),
    );
    const next = settled(doc, 4, v => recolour(v, [id(v)], 'primary', '#00ff00ff'), 'all');
    const items = keys(next).map(k => (k.pose.kind === 'vector' ? k.pose.items[0] : null)!);
    expect(items.map(p => p.fill)).toEqual(['#00ff00ff', '#00ff00ff']);
    expect(items[0].subpaths).toBe((keys(doc)[0].pose as { items: typeof items }).items[0].subpaths);
    expect(items[1].subpaths[0].nodes[1].p.x).toBeCloseTo(2 * items[0].subpaths[0].nodes[1].p.x, 9);
  });

  it('a changed evolution is taken as it is, its « Début » reflected again', () => {
    const { doc } = balloon();
    const next = settled(doc, 7, v => setPassage(v, id(v), 0, { ease: 'out' }));
    expect(keys(next)[0].ease).toBe('out');
    expect(top(next).t).toEqual(top(doc).t);
    expect(reflectsStart(top(next))).toBe(true);
  });
});
