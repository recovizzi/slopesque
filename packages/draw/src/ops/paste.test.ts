// Copying and pasting layers (spec draw-app « Calques : copier et coller »): copies with new ids at the same place, on
// top; in the same level the frames are the same, in another one they follow their rank; in a still level an
// evolution keeps the copied frame's state and an animated layer is refused; the limits; the stamps and assets carried.
import { describe, expect, test } from 'vitest';
import { animated, ids } from '../anim/test-support.js';
import { frameView } from '../anim/frame-edit.js';
import { poseOf } from '../anim/pose.js';
import { parseDocument } from '../document.js';
import { comp, evolving, nested } from '../levels/test-support.js';
import { levelView, writeLevel } from '../levels/lens.js';
import { FULL_PROFILE } from '../profile.js';
import { blank, rect, withRects } from '../test-support.js';
import type { DrawDocument, Layer } from '../types.js';
import { removeLayers } from './layers.js';
import { layerCopy, pasteLayers } from './paste.js';

const valid = (d: DrawDocument) => expect(parseDocument(JSON.parse(JSON.stringify(d)))).toMatchObject({ ok: true });
const ok = <T extends object>(r: ({ ok: true; doc: DrawDocument } & T) | { ok: false }) => {
  if (!r.ok) throw new Error('refused');
  return r;
};

describe('pasteLayers', () => {
  test('copies on top, new ids, same name and place', () => {
    const d = withRects(2);
    const copy = layerCopy(d, [d.layers[0].id])!;
    const r = ok(pasteLayers(d, copy, [], FULL_PROFILE));
    expect(r.doc.layers).toHaveLength(3);
    const pasted = r.doc.layers[2];
    expect(r.ids).toEqual([pasted.id]);
    expect(pasted.id).not.toBe(d.layers[0].id);
    expect(pasted.name).toBe(d.layers[0].name);
    expect(pasted.t).toEqual(d.layers[0].t);
    valid(r.doc);
  });

  test('nothing chosen: no copy', () => {
    expect(layerCopy(withRects(1), ['nope'])).toBeNull();
  });

  test('refused past the level’s layers', () => {
    const d = withRects(10);
    const r = pasteLayers(d, layerCopy(d, [d.layers[0].id])!, [], FULL_PROFILE);
    expect(r).toMatchObject({ ok: false, refusal: { kind: 'layers', limit: 10 } });
  });

  test('the same level keeps the span and the steps on their frames', () => {
    const d = animated(6);
    const f = ids(d);
    const l: Layer = { ...evolving(rect(d), f[1], f[4], { x: 300 }), span: { from: f[1], to: f[4] } };
    const doc = { ...d, layers: [...d.layers, l] };
    const r = ok(pasteLayers(doc, layerCopy(frameView(doc, 2), [l.id])!, [], FULL_PROFILE));
    const pasted = r.doc.layers.at(-1)!;
    expect(pasted.span).toEqual({ from: f[1], to: f[4] });
    expect(pasted.motion?.keys.map(k => k.frame)).toEqual([f[1], f[4]]);
  });

  test('another level: the steps and the cells follow their rank', () => {
    const { doc, path } = nested(1, 6);
    const project = levelView(doc, [])!;
    const f = ids(project);
    const l: Layer = evolving(rect(doc), f[0], f[2], { x: 300 });
    const withL = { ...project, layers: [...project.layers, l] };
    const copy = layerCopy(withL, [l.id, withL.layers[0].id])!; // the evolving rectangle and the animated layer
    const inner = levelView(withL, path)!;
    const r = ok(pasteLayers(inner, copy, path, FULL_PROFILE));
    const g = ids(inner);
    const [frames, moving] = r.doc.layers.slice(-2);
    expect(moving.motion?.keys.map(k => k.frame)).toEqual([g[0], g[2]]);
    expect(frames.kind === 'frames' && Object.keys(frames.cells).sort()).toEqual([...g].sort()); // 4 of the 6 cells
    valid(writeLevel(withL, path, r.doc));
  });

  test('copied on a frame between its steps: the pasted evolution reflects its first step, here or in another level', () => {
    const { doc, path } = nested(1, 6);
    const f = ids(doc);
    const l = evolving(rect(doc), f[0], f[3], { x: 500 });
    const project = { ...doc, layers: [...doc.layers, l] };
    const copy = layerCopy(frameView(project, 2), [l.id])!;
    expect(copy.layers[0].t.x).not.toBeCloseTo(l.t.x);
    const alone = removeLayers(project, [l.id]);
    const here = ok(pasteLayers(alone, copy, [], FULL_PROFILE)).doc;
    expect(poseOf(here.layers.at(-1)!)).toEqual(l.motion!.keys[0].pose);
    valid(here);
    const inner = ok(pasteLayers(levelView(project, path)!, copy, path, FULL_PROFILE)).doc;
    expect(inner.layers.at(-1)!.motion).not.toBeNull();
    expect(poseOf(inner.layers.at(-1)!)).toEqual(l.motion!.keys[0].pose);
    valid(writeLevel(project, path, inner));
  });

  test('another level too short for the steps: the copied frame’s state, without the evolution', () => {
    const { doc, path } = nested(1, 6);
    const f = ids(doc);
    const l = evolving(rect(doc), f[0], f[5], { x: 500 });
    const project = { ...doc, layers: [...doc.layers, l] };
    const copy = layerCopy(frameView(project, 5), [l.id])!;
    const r = ok(pasteLayers(levelView(project, path)!, copy, path, FULL_PROFILE));
    const pasted = r.doc.layers.at(-1)!;
    expect(pasted.motion).toBeNull();
    expect(pasted.t.x).toBeCloseTo(500);
  });

  test('a still level: no span, no evolution; an animated layer refused', () => {
    const d = animated(4);
    const f = ids(d);
    const l: Layer = { ...evolving(rect(d), f[0], f[3], { x: 400 }), span: { from: f[1], to: f[2] } };
    const doc = { ...d, layers: [...d.layers, l] };
    const still = blank();
    const r = ok(pasteLayers(still, layerCopy(frameView(doc, 3), [l.id])!, [], FULL_PROFILE));
    const pasted = r.doc.layers.at(-1)!;
    expect(pasted.span).toBeNull();
    expect(pasted.motion).toBeNull();
    expect(pasted.t.x).toBeCloseTo(400);
    valid(r.doc);
    const frames = pasteLayers(still, layerCopy(doc, [doc.layers[0].id])!, [], FULL_PROFILE);
    expect(frames).toMatchObject({ ok: false, refusal: { kind: 'stillLevel' } });
  });

  test('a composition: its whole subtree new, refused past the depth', () => {
    const { doc, path } = nested(2, 4);
    const top = doc.layers.at(-1)!;
    const r = ok(pasteLayers(doc, layerCopy(doc, [top.id])!, [], FULL_PROFILE));
    valid(r.doc);
    const deep = levelView(doc, path)!;
    const refused = pasteLayers(deep, layerCopy(doc, [top.id])!, path, FULL_PROFILE);
    expect(refused).toMatchObject({ ok: false, refusal: { kind: 'depth', limit: 3 } });
    const inner = comp(doc, [rect(doc)]);
    expect(pasteLayers(deep, layerCopy({ ...doc, layers: [inner] }, [inner.id])!, path, FULL_PROFILE).ok).toBe(true);
  });

  test('the stamps and assets go with the copy, after its layers were deleted', () => {
    const d = animated(2);
    const stampId = 's1';
    const element = rect(d);
    const frames = d.layers[0];
    if (frames.kind !== 'frames') throw new Error('frames');
    const cells = { ...frames.cells, [ids(d)[0]]: { base: { from: 'blank' as const }, stamps: [stampId] } };
    const doc: DrawDocument = {
      ...d,
      layers: [{ ...frames, cells }],
      stamps: { [stampId]: { element, mode: 'over' } },
    };
    valid(doc);
    const copy = layerCopy(doc, [frames.id])!;
    const gone = removeLayers(doc, [frames.id]);
    expect(gone.stamps).toEqual({});
    const r = ok(pasteLayers(gone, copy, [], FULL_PROFILE));
    expect(r.doc.stamps[stampId]).toBeDefined();
    valid(r.doc);
  });
});
