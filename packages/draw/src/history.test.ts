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
import { setOpacity, translateLayers } from './ops/layers.js';
import { FULL_PROFILE } from './profile.js';
import { blank, withImage, withRects } from './test-support.js';

const limits = FULL_PROFILE.limits;

describe('history', () => {
  it('undoes the last 50 of 51 steps; the first stays', () => {
    const d0 = withRects(1);
    const id = d0.layers[0].id;
    let h = createHistory(d0, limits);
    for (let i = 1; i <= 51; i++) h = push(h, translateLayers(h.present, [id], 1, 0));
    expect(h.past).toHaveLength(50);
    for (let i = 0; i < 51; i++) h = undo(h);
    expect(h.present.layers[0].t.x).toBe(101);
    expect(canUndo(h)).toBe(false);
    expect(canRedo(h)).toBe(true);
    for (let i = 0; i < 50; i++) h = redo(h);
    expect(h.present.layers[0].t.x).toBe(151);
    expect(redo(h)).toBe(h);
  });

  it('ignores a change that changed nothing; a push drops the redos', () => {
    const d = withRects(1);
    let h = createHistory(d, limits);
    expect(push(h, d)).toBe(h);
    h = push(h, translateLayers(d, [d.layers[0].id], 5, 0));
    h = undo(h);
    expect(h.present).toBe(d);
    h = push(h, translateLayers(d, [d.layers[0].id], 0, 5));
    expect(canRedo(h)).toBe(false);
    expect(undo(createHistory(d, limits)).present).toBe(d);
  });

  it('keeps one step for a gesture (same key), closed by another push, an undo, or endGesture', () => {
    const d = withRects(1);
    const id = d.layers[0].id;
    let h = createHistory(d, limits);
    for (const o of [0.9, 0.8, 0.7]) h = push(h, setOpacity(h.present, id, o), `opacity:${id}`);
    expect(h.past).toHaveLength(1);
    expect(h.present.layers[0].opacity).toBe(0.7);
    h = endGesture(h);
    h = push(h, setOpacity(h.present, id, 0.6), `opacity:${id}`);
    expect(h.past).toHaveLength(2);
    h = undo(h);
    h = push(h, setOpacity(h.present, id, 0.5), `opacity:${id}`);
    expect(h.past).toHaveLength(2);
    expect(undo(h).present.layers[0].opacity).toBe(0.7);
  });

  it('shares structure between steps: untouched layers are the same objects', () => {
    const d = withRects(3);
    let h = createHistory(d, limits);
    h = push(h, translateLayers(d, [d.layers[0].id], 1, 0));
    expect(h.present.layers[1]).toBe(h.past[0].layers[1]);
    expect(h.present.palette).toBe(h.past[0].palette);
  });

  it('drops the oldest steps when the blobs they retain pass the byte bound', () => {
    const small = { history: 50, historyBytes: 250 };
    let h = createHistory(blank(), small);
    h = push(h, withImage(h.present, 'a', 100));
    h = push(h, withImage(h.present, 'b', 100));
    expect(retainedBytes([h.present, ...h.past])).toBe(200);
    expect(h.past).toHaveLength(2);
    h = push(h, withImage(blank(), 'c', 100));
    expect(retainedBytes([h.present, ...h.past])).toBeLessThanOrEqual(250);
    expect(h.past.length).toBeLessThan(3);
    expect(Object.keys(h.present.assets)).toHaveLength(1);
    const huge = push(createHistory(blank(), small), withImage(blank(), 'd', 1000));
    expect(huge.past).toHaveLength(0);
    expect(huge.present.layers).toHaveLength(1);
  });

  it('replaces the present without a step', () => {
    const d = withRects(1);
    const h = replacePresent(push(createHistory(blank(), limits), d), withRects(2));
    expect(h.past).toHaveLength(1);
    expect(h.present.layers).toHaveLength(2);
  });
});
