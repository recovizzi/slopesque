// The compositions' operations (add-draw-motion tasks 4.1, 4.2; spec « Composition : animer un calque », « le temps »,
// « imbrication et limites », « dupliquer et supprimer »): compose, its refusals, playback, the parent's timeline
// fitted on the way up, duplicate, delete.
import { describe, expect, it } from 'vitest';
import { addFrame } from '../anim/frames.js';
import { stampFrames } from '../anim/cells.js';
import { layerAt } from '../anim/motion.js';
import { poseOf } from '../anim/pose.js';
import { levelRecipe } from '../anim/recipe.js';
import { setSpan } from '../anim/still.js';
import { animated, framesLayer, ids } from '../anim/test-support.js';
import { parseDocument } from '../document.js';
import { createHistory, push, undo } from '../history.js';
import { makeInk, makeShape } from '../layers.js';
import { compAt, levelView, withinLevel, type LevelPath } from '../levels/lens.js';
import { comp, evolving, nested, rect } from '../levels/test-support.js';
import { compMatrix, countLayers, treeFrameIds } from '../levels/tree.js';
import { stepsBox } from '../mix/box.js';
import { FULL_PROFILE } from '../profile.js';
import { blank, plus, withRects } from '../test-support.js';
import type { CompLayer, DrawDocument, Id } from '../types.js';
import type { OpResult } from '../op-result.js';
import { compose, composeRefusal, fitParentTimeline, setPlayback } from './comp.js';
import { duplicateLayers, removeLayers, setLocked } from './layers.js';
import { recolour } from './paint.js';

const P = FULL_PROFILE;
function ok<T extends object>(r: OpResult<T>) {
  if (!r.ok) throw new Error(`refused: ${r.refusal.kind}`);
  return r;
}
const valid = (d: DrawDocument) => expect(parseDocument(JSON.parse(JSON.stringify(d)))).toMatchObject({ ok: true });
const made = (d: DrawDocument, id: Id | null): CompLayer => {
  const c = d.layers.find(l => l.id === id);
  if (c?.kind !== 'comp') throw new Error('no composition');
  return c;
};
/** The box of what each frame of a level shows. */
const boxes = (v: DrawDocument) =>
  (v.timeline?.frames ?? [null]).map((_, i) => stepsBox(levelRecipe(v, v.timeline ? i : null).steps, v.canvas));
/** A still document on a canvas an animation can have (600 × 400). */
const small = (): DrawDocument => ({ ...blank(), canvas: { ...blank().canvas, width: 600, height: 400 } });
const star = (d: DrawDocument) => makeShape(d, { shape: 'star', w: 120, h: 120, strokeWidth: 0 }, { x: 300, y: 200 });

describe('compose', () => {
  it('« Animer une étoile »: a neutral composition in its place, its timeline a copy with new ids, nothing moves', () => {
    const d = plus(animated(12), star(animated(12)));
    const before = boxes(d);
    const s = d.layers[1];
    const r = ok(compose(d, [s.id], [], P));
    const c = made(r.doc, r.id);
    expect(r.doc.layers.map(l => l.kind)).toEqual(['frames', 'comp']);
    expect(c).toMatchObject({ name: s.name, playback: 'loop', opacity: 1, span: null, motion: null, mask: [] });
    expect(compMatrix(c, d.canvas)).toEqual([1, 0, 0, 1, 0, 0]);
    expect(c.layers).toEqual([{ ...s, span: null }]);
    expect(c.timeline.frames.map(f => f.ms)).toEqual(d.timeline!.frames.map(f => f.ms));
    expect(c.timeline.frames.some(f => ids(d).includes(f.id))).toBe(false);
    expect(boxes(r.doc)).toEqual(before);
    expect(countLayers(r.doc)).toBe(countLayers(d) + 1);
    valid(r.doc);
  });

  it('« Animer ensemble »: several layers of the same span, in their order, « Composition 1 », the span’s frames', () => {
    let d = withRects(3, animated(12));
    const f = ids(d);
    const [, a, b, c] = d.layers.map(l => l.id);
    for (const id of [a, c]) d = setSpan(d, id, f.slice(3, 9));
    expect(compose(d, [a, b], [], P)).toEqual({ ok: false, refusal: { kind: 'spans' } });
    const r = ok(compose(d, [a, c], [], P));
    const k = made(r.doc, r.id);
    expect(k.name).toBe('Composition 1');
    expect(k.span).toEqual({ from: f[3], to: f[8] });
    expect(k.layers.map(l => l.id)).toEqual([a, c]);
    expect(k.layers.every(l => l.span === null)).toBe(true);
    expect(k.timeline.frames).toHaveLength(6);
    expect(r.doc.layers.map(l => l.id)).toEqual([d.layers[0].id, b, k.id]); // where the topmost was
    expect(boxes(r.doc)).toEqual(boxes(d));
    valid(r.doc);
  });

  it('takes an animated layer whole: its cells follow the new frame ids, the same cells', () => {
    let d = animated(4);
    const anim = framesLayer(d);
    d = stampFrames(d, anim.id, [ids(d)[1]], makeInk(d, { x: 10, y: 10 }), 'over');
    const r = ok(compose(d, [anim.id], [], P));
    const k = made(r.doc, r.id);
    const inner = k.layers[0];
    if (inner.kind !== 'frames') throw new Error(inner.kind);
    const cells = ids(d).map(f => framesLayer(d).cells[f]);
    expect(k.timeline.frames.map(f => inner.cells[f.id])).toEqual(cells);
    expect(cells.every((c, i) => c === inner.cells[k.timeline.frames[i].id])).toBe(true);
    valid(r.doc);
  });

  it('replaces a step outside the span by one at its bound, at the state computed there', () => {
    let d = withRects(1, animated(12));
    const f = ids(d);
    const id = d.layers[1].id;
    d = { ...d, layers: d.layers.map(l => (l.id === id ? evolving(l, f[1], f[10], { x: 600, rotation: 90 }) : l)) };
    d = setSpan(d, id, f.slice(3, 9));
    const src = d.layers[1];
    const r = ok(compose(d, [id], [], P));
    const k = made(r.doc, r.id);
    const inner = k.layers[0];
    const keys = inner.motion!.keys;
    expect(keys.map(x => x.frame)).toEqual([k.timeline.frames[0].id, k.timeline.frames[5].id]);
    expect(keys[0].pose).toEqual(poseOf(layerAt(d, src, 3)));
    expect(keys[1].pose).toEqual(poseOf(layerAt(d, src, 8)));
    expect(keys.map(x => [x.ease, x.spin, x.turns])).toEqual([
      ['smooth', 'cw', 0],
      ['smooth', 'cw', 0],
    ]);
    valid(r.doc);
  });

  it('in a still level: one frame of the initial delay', () => {
    const d = withRects(2, small());
    const r = ok(compose(d, [d.layers[0].id], [], P));
    expect(made(r.doc, r.id).timeline.frames).toEqual([{ id: expect.any(String), ms: 100 }]);
    expect(r.doc.timeline).toBeNull();
    expect(boxes(r.doc)).toEqual(boxes(d));
    valid(r.doc);
  });

  it('works in a composition (a level seen as a document), its new frame ids unique in the whole document', () => {
    const { doc, path } = nested(2);
    const v = levelView(doc, path)!;
    const r = ok(withinLevel(doc, path, x => compose(x, [v.layers[0].id], path, P), P));
    expect(compAt(r.doc, path)!.layers[0].kind).toBe('comp');
    expect(new Set(treeFrameIds(r.doc)).size).toBe(treeFrameIds(r.doc).length);
    valid(r.doc);
  });

  it('nothing chosen: no change', () => {
    const d = withRects(1);
    expect(compose(d, ['nobody'], [], P)).toEqual({ ok: true, doc: d, id: null });
  });
});

describe('the refusals of compose', () => {
  it('a locked layer, no composition or animation in the profile, a canvas larger than an animation’s side', () => {
    const d = withRects(1);
    const id = d.layers[0].id;
    expect(composeRefusal(setLocked(d, id, true), [id], [], P)).toEqual({ kind: 'locked' });
    expect(composeRefusal(d, [id], [], { ...P, comp: null })).toEqual({ kind: 'comp' });
    expect(composeRefusal(d, [id], [], { ...P, animation: null })).toEqual({ kind: 'animation' });
    const big = { ...d, canvas: { ...d.canvas, width: 1200, height: 900 } };
    expect(composeRefusal(big, [id], [], P)).toEqual({ kind: 'side', limit: 800, width: 1200, height: 900 });
  });

  it('« Le quatrième niveau »: past three levels, counting the compositions chosen', () => {
    const { doc, path } = nested(3);
    const at = (p: LevelPath) => levelView(doc, p)!;
    const deep = at(path);
    expect(composeRefusal(deep, [deep.layers[0].id], path, P)).toEqual({ kind: 'depth', limit: 3 });
    const two = path.slice(0, 2);
    expect(composeRefusal(at(two), [at(two).layers[0].id], two, P)).toBeNull();
    expect(composeRefusal(at(two), [path[2]], two, P)).toEqual({ kind: 'depth', limit: 3 }); // holds one level
  });

  it('« Le 41e calque »: past the project’s 40 layers (withinLevel)', () => {
    let d = animated(4);
    d = { ...d, layers: [] };
    for (let i = 0; i < 4; i++)
      d = plus(
        d,
        comp(
          d,
          Array.from({ length: 9 }, () => rect(d)),
        ),
      );
    expect(countLayers(d)).toBe(40);
    const path = [d.layers[0].id];
    const inner = levelView(d, path)!.layers[0].id;
    const r = withinLevel(d, path, v => compose(v, [inner], path, P), P);
    expect(r).toEqual({ ok: false, refusal: { kind: 'allLayers', limit: 40, count: 40 } });
  });
});

describe('playback, and the parent’s timeline on the way up', () => {
  it('« En boucle » / « Une fois »: compositions only, not a locked one', () => {
    const d = plus(animated(4), comp(animated(4), [rect(animated(4))]));
    const id = d.layers[1].id;
    const once = setPlayback(d, id, 'once');
    expect(made(once, id).playback).toBe('once');
    expect(setPlayback(once, id, 'once')).toBe(once);
    expect(setPlayback(setLocked(d, id, true), id, 'once').layers[1]).toMatchObject({ playback: 'loop' });
    expect(setPlayback(d, d.layers[0].id, 'once')).toBe(d);
  });

  it('« Depuis un projet fixe »: 9 frames added inside, then up — the project animated with its 10 delays; undone', () => {
    const d = withRects(2, small());
    const r = ok(compose(d, [d.layers[1].id], [], P));
    const path = [r.id!];
    let doc = r.doc;
    for (let i = 0; i < 9; i++) {
      const v = levelView(doc, path)!;
      doc = ok(withinLevel(doc, path, x => addFrame(x, v.timeline!.frames.at(-1)!.id, P), P)).doc;
    }
    let h = push(createHistory(doc, P.limits), doc, path);
    const up = fitParentTimeline(doc, path);
    expect(up.timeline!.frames.map(f => f.ms)).toEqual(Array(10).fill(100));
    expect(new Set(treeFrameIds(up)).size).toBe(20);
    expect(up.layers[0]).toBe(doc.layers[0]); // its spans: none in a still project
    valid(up);
    h = push(h, up, []);
    expect(undo(h).history.present.doc.timeline).toBeNull();
    expect(fitParentTimeline(up, path)).toBe(up); // the parent has its frames now
  });

  it('a parent of one frame: its frame kept first, its cells linked to every frame, its spans on it stretched', () => {
    let d = withRects(1, animated(1));
    const only = ids(d)[0];
    d = setSpan(d, d.layers[1].id, [only]);
    d = plus(d, comp(d, [rect(d)], 3, 'loop', 200));
    const path = [d.layers[2].id];
    const up = fitParentTimeline(d, path);
    const frames = up.timeline!.frames;
    expect(frames.map(f => f.ms)).toEqual([200, 200, 200]);
    expect(frames[0].id).toBe(only);
    const cell = framesLayer(d).cells[only];
    expect(frames.every(f => framesLayer(up).cells[f.id] === cell)).toBe(true);
    expect(up.layers[1].span).toEqual({ from: only, to: frames[2].id });
    valid(up);
  });

  it('nothing to fit: a parent of several frames, a composition of one, a path gone', () => {
    const { doc, path } = nested(2);
    expect(fitParentTimeline(doc, path)).toBe(doc);
    const one = plus(withRects(1), comp(blank(), [rect(blank())], 1));
    expect(fitParentTimeline(one, [one.layers[1].id])).toBe(one);
    expect(fitParentTimeline(doc, ['gone'])).toBe(doc);
  });
});

describe('duplicate and delete a composition', () => {
  it('« Deux étoiles indépendantes »: the copy rekeyed whole; recolouring its star leaves the original’s', () => {
    const d0 = plus(animated(4), star(animated(4)));
    const r = ok(compose(d0, [d0.layers[1].id], [], P));
    const copy = ok(duplicateLayers(r.doc, [r.id!], P));
    const [orig, twin] = [made(copy.doc, r.id), made(copy.doc, copy.ids[0])];
    expect(twin.name).toBe(`${orig.name} (copie)`);
    expect(twin.layers[0].id).not.toBe(orig.layers[0].id);
    expect(twin.timeline.frames.map(f => f.ms)).toEqual(orig.timeline.frames.map(f => f.ms));
    valid(copy.doc);
    const path = [twin.id];
    const starId = twin.layers[0].id;
    const red = ok(withinLevel(copy.doc, path, v => recolour(v, [starId], 'primary', '#ff0000ff'), P)).doc;
    expect(made(red, twin.id).layers[0]).toMatchObject({ fill: '#ff0000ff' });
    expect(made(red, orig.id)).toBe(orig);
  });

  it('a nested composition’s copy: new ids at every depth, its stamps shared', () => {
    const { doc, path } = nested(3);
    const anim = framesLayer(doc);
    const withStamp = stampFrames(doc, anim.id, [ids(doc)[0]], makeInk(doc, { x: 1, y: 1 }), 'over');
    const copy = ok(duplicateLayers(withStamp, [path[0]], P));
    expect(countLayers(copy.doc)).toBe(countLayers(withStamp) + 6);
    expect(Object.keys(copy.doc.stamps)).toEqual(Object.keys(withStamp.stamps));
    valid(copy.doc);
  });

  it('deleting one deletes its subtree; its stamps go, another level’s stay', () => {
    const { doc, path } = nested(2);
    const v = levelView(doc, path)!;
    const inner = makeShape(doc, { shape: 'rect', w: 5, h: 5, strokeWidth: 0 }, { x: 5, y: 5 });
    const ink = makeInk(doc, { x: 0, y: 0 });
    const withFrames = ok(
      withinLevel(
        doc,
        path,
        x => ({ ok: true, doc: { ...x, layers: [...x.layers, { ...framesLayer(animated(1)), id: 'f', cells: {} }] } }),
        P,
      ),
    ).doc;
    const frame = v.timeline!.frames[0].id;
    const stamped = ok(
      withinLevel(withFrames, path, x => ({ ok: true, doc: stampFrames(x, 'f', [frame], ink, 'over') }), P),
    ).doc;
    const top = stampFrames(stamped, framesLayer(stamped).id, [ids(stamped)[0]], inner, 'over');
    expect(Object.keys(top.stamps)).toHaveLength(2);
    const gone = removeLayers(top, [path[0]]);
    expect(countLayers(gone)).toBe(1);
    expect(Object.keys(gone.stamps)).toHaveLength(1);
    valid(gone);
  });
});
