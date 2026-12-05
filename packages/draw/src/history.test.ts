import { describe, expect, it } from 'vitest';
import {
  canRedo,
  canUndo,
  createHistory,
  endGesture,
  push,
  redo,
  replacePresent,
  retainedBytes,
  undo,
} from './history.js';
import { compAt, withinLevel } from './levels/lens.js';
import { nested } from './levels/test-support.js';
import { removeLayers, setOpacity, translateLayers } from './ops/layers.js';
import { FULL_PROFILE } from './profile.js';
import { blank, withImage, withRects } from './test-support.js';
import type { DrawDocument } from './types.js';

const limits = FULL_PROFILE.limits;

describe('history', () => {
  it('undoes the last 50 of 51 steps; the first stays', () => {
    const d0 = withRects(1);
    const id = d0.layers[0].id;
    let h = createHistory(d0, limits);
    for (let i = 1; i <= 51; i++) h = push(h, translateLayers(h.present.doc, [id], 1, 0), []);
    expect(h.past).toHaveLength(50);
    for (let i = 0; i < 51; i++) h = undo(h).history;
    expect(h.present.doc.layers[0].t.x).toBe(101);
    expect(canUndo(h)).toBe(false);
    expect(canRedo(h)).toBe(true);
    for (let i = 0; i < 50; i++) h = redo(h).history;
    expect(h.present.doc.layers[0].t.x).toBe(151);
    expect(redo(h).history).toBe(h);
  });

  it('ignores a change that changed nothing; a push drops the redos', () => {
    const d = withRects(1);
    let h = createHistory(d, limits);
    expect(push(h, d, [])).toBe(h);
    h = push(h, translateLayers(d, [d.layers[0].id], 5, 0), []);
    h = undo(h).history;
    expect(h.present.doc).toBe(d);
    h = push(h, translateLayers(d, [d.layers[0].id], 0, 5), []);
    expect(canRedo(h)).toBe(false);
    expect(undo(createHistory(d, limits)).history.present.doc).toBe(d);
  });

  it('keeps one step for a gesture (same key), closed by another push, an undo, or endGesture', () => {
    const d = withRects(1);
    const id = d.layers[0].id;
    let h = createHistory(d, limits);
    for (const o of [0.9, 0.8, 0.7]) h = push(h, setOpacity(h.present.doc, id, o), [], `opacity:${id}`);
    expect(h.past).toHaveLength(1);
    expect(h.present.doc.layers[0].opacity).toBe(0.7);
    h = endGesture(h);
    h = push(h, setOpacity(h.present.doc, id, 0.6), [], `opacity:${id}`);
    expect(h.past).toHaveLength(2);
    h = undo(h).history;
    h = push(h, setOpacity(h.present.doc, id, 0.5), [], `opacity:${id}`);
    expect(h.past).toHaveLength(2);
    expect(undo(h).history.present.doc.layers[0].opacity).toBe(0.7);
  });

  it('shares structure between steps: untouched layers are the same objects', () => {
    const d = withRects(3);
    let h = createHistory(d, limits);
    h = push(h, translateLayers(d, [d.layers[0].id], 1, 0), []);
    expect(h.present.doc.layers[1]).toBe(h.past[0].doc.layers[1]);
    expect(h.present.doc.palette).toBe(h.past[0].doc.palette);
  });

  it('drops the oldest steps when the blobs they retain pass the byte bound', () => {
    const small = { history: 50, historyBytes: 250 };
    let h = createHistory(blank(), small);
    h = push(h, withImage(h.present.doc, 'a', 100), []);
    h = push(h, withImage(h.present.doc, 'b', 100), []);
    const docs = (x: typeof h) => [x.present.doc, ...x.past.map(p => p.doc)];
    expect(retainedBytes(docs(h))).toBe(200);
    expect(h.past).toHaveLength(2);
    h = push(h, withImage(blank(), 'c', 100), []);
    expect(retainedBytes(docs(h))).toBeLessThanOrEqual(250);
    expect(h.past.length).toBeLessThan(3);
    expect(Object.keys(h.present.doc.assets)).toHaveLength(1);
    const huge = push(createHistory(blank(), small), withImage(blank(), 'd', 1000), []);
    expect(huge.past).toHaveLength(0);
    expect(huge.present.doc.layers).toHaveLength(1);
  });

  it('replaces the present without a step', () => {
    const d = withRects(1);
    const h = replacePresent(push(createHistory(blank(), limits), d, ['c']), withRects(2));
    expect(h.past).toHaveLength(1);
    expect(h.present.doc.layers).toHaveLength(2);
    expect(h.present.level).toEqual(['c']);
  });
});

describe('history by level (add-draw-motion § 10)', () => {
  const at = (doc: DrawDocument, path: readonly string[], f: (v: DrawDocument) => DrawDocument) => {
    const r = withinLevel(doc, path, f, FULL_PROFILE);
    if (!r.ok) throw new Error('refused');
    return r.doc;
  };

  it('each step keeps its level; undo goes to the undone step’s, redo to the redone one’s', () => {
    const { doc, path } = nested(2, 2);
    const inner = (d: DrawDocument) => compAt(d, path)!.layers[0].id;
    let h = createHistory(doc, limits);
    expect(h.present.level).toEqual([]);
    const d1 = at(doc, path, v => translateLayers(v, [inner(doc)], 5, 0));
    h = push(h, d1, path);
    const d2 = translateLayers(d1, [d1.layers[0].id], 1, 0);
    h = push(h, d2, []);
    expect(h.past.map(p => p.level)).toEqual([[], path]);
    let move = undo(h);
    expect(move.level).toEqual([]); // the project's step undone: the project
    move = undo(move.history);
    expect(move.level).toEqual(path); // the step in the composition undone: there
    expect(move.history.present.doc).toBe(doc);
    move = redo(move.history);
    expect(move).toMatchObject({ level: path });
    expect(move.history.present.doc).toBe(d1);
    expect(redo(move.history).level).toEqual([]);
  });

  it('a composition gone in the document shown: the level above it', () => {
    const { doc, path } = nested(2, 2);
    const d1 = at(doc, path, v => translateLayers(v, [v.layers[0].id], 5, 0));
    const before = at(doc, path.slice(0, 1), v => removeLayers(v, [path[1]])); // the inner composition removed
    let h = createHistory(before, limits);
    h = push(h, d1, path); // a step that brought it back (an undo's redo, say)
    expect(undo(h).level).toEqual(path.slice(0, 1));
    expect(undo(createHistory(doc, limits)).level).toEqual([]);
  });

  it('a gesture’s steps take the level of the last change; the present replaced keeps its level', () => {
    const { doc, path } = nested(1, 2);
    const id = compAt(doc, path)!.layers[0].id;
    let h = createHistory(doc, limits);
    for (const o of [0.9, 0.8])
      h = push(
        h,
        at(h.present.doc, path, v => setOpacity(v, id, o)),
        path,
        'g',
      );
    expect(h.past).toHaveLength(1);
    expect(h.present.level).toEqual(path);
    expect(replacePresent(h, doc).present.level).toEqual(path);
  });
});
