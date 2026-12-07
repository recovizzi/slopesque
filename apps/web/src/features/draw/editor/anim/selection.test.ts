// The strip's selection rules: a click, Maj + click, while playing; the frame and the keys followed after the
// document changes; the selection's words.
import { deleteFrames, everyOtherFrame, FULL_PROFILE, type DrawDocument } from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { animated, animStore, frameIds } from '../test/anim';
import { blank } from '../test/docs';
import {
  clickFrame,
  followFrames,
  framesWords,
  goToFrame,
  moveKey,
  rangeText,
  selectedFrames,
  stepKey,
  type StripState,
} from './selection';

const doc = animated(24);
const f = frameIds(doc);
const at = (i: number, keys: [number, number] = [i, i], playing = false): StripState => ({
  frame: f[i],
  frameKeys: { a: f[keys[0]], b: f[keys[1]] },
  playing,
});

describe('choosing frames', () => {
  test('a click: the current frame and the selection', () => {
    expect(clickFrame(at(3), f[7], false)).toEqual({ frame: f[7], frameKeys: { a: f[7], b: f[7] } });
  });

  test('Maj + click: the span from the current frame to it, the current one kept', () => {
    const next = { ...at(7), ...clickFrame(at(7), f[19], true) };
    expect(next.frame).toBe(f[7]);
    expect(selectedFrames(doc, next)).toEqual(f.slice(7, 20));
    expect(rangeText(doc, selectedFrames(doc, next))).toBe('8 → 20');
    // backwards: the same frames, in the timeline's order
    const back = { ...at(19), ...clickFrame(at(19), f[7], true) };
    expect(selectedFrames(doc, back)).toEqual(f.slice(7, 20));
  });

  test('while playing, a click moves the playhead only', () => {
    expect(clickFrame(at(2, [8, 12], true), f[5], false)).toEqual({ frame: f[5] });
    expect(clickFrame(at(2, [8, 12], true), f[5], true)).toEqual({ frame: f[5] });
  });

  test('a key of the bracket dragged: the other one stays', () => {
    expect(moveKey({ a: f[2], b: f[6] }, 'b', f[9])).toEqual({ a: f[2], b: f[9] });
    const same = { a: f[2], b: f[6] };
    expect(moveKey(same, 'a', f[2])).toBe(same);
  });

  test('the words of the actions', () => {
    expect(framesWords(doc, f.slice(7, 20))).toBe('les images 8 → 20');
    expect(framesWords(doc, [f[11]])).toBe('l’image 12');
    expect(selectedFrames(blank(), { frame: null, frameKeys: null })).toEqual([]);
  });
});

describe('following the document', () => {
  const follow = (next: DrawDocument, s: StripState) => ({ ...s, ...followFrames(doc, next, s) });

  test('nothing to change while the frames are there', () => {
    expect(followFrames(doc, doc, at(3, [2, 5]))).toBeNull();
  });

  test('the current frame deleted: the one now at its place; a span deleted: the current frame', () => {
    const s = follow(deleteFrames(doc, f.slice(7, 20)), at(7, [7, 19]));
    expect(s.frame).toBe(f[20]);
    expect(s.frameKeys).toEqual({ a: f[20], b: f[20] });
  });

  test('the last frames deleted: the new last one', () => {
    expect(follow(deleteFrames(doc, f.slice(20)), at(23)).frame).toBe(f[19]);
  });

  test('a key gone (one frame in two): what is left of the span', () => {
    const next = everyOtherFrame(doc, f.slice(2, 8), FULL_PROFILE); // keeps 3, 5, 7 of 3…8
    const s = follow(next, at(2, [2, 7]));
    expect(s.frameKeys).toEqual({ a: f[2], b: f[6] });
  });

  test('a still document: no frame, no selection, no playing', () => {
    expect(followFrames(doc, blank(), at(3, [3, 3], true))).toEqual({ frame: null, frameKeys: null, playing: false });
    expect(followFrames(blank(), blank(), { frame: null, frameKeys: null, playing: false })).toBeNull();
  });

  test('become animated: its first frame', () => {
    const s = { ...followFrames(blank(), doc, { frame: null, frameKeys: null, playing: false }) };
    expect(s).toEqual({ frame: f[0], frameKeys: { a: f[0], b: f[0] }, playing: false });
  });
});

describe('moving by a step', () => {
  test('goToFrame: the frame alone selected, the animation stopped', () => {
    const store = animStore(5);
    const ids = frameIds(store.getState().history.present.doc);
    store.getState().set({ playing: true });
    goToFrame(store, ids[3]);
    expect(store.getState()).toMatchObject({ frame: ids[3], frameKeys: { a: ids[3], b: ids[3] }, playing: false });
  });

  test('stepKey: a key moves one frame and stops at the ends', () => {
    const store = animStore(5);
    const ids = frameIds(store.getState().history.present.doc);
    store.getState().set({ frameKeys: { a: ids[0], b: ids[3] } });
    stepKey(store, 'b', 1);
    expect(store.getState().frameKeys).toEqual({ a: ids[0], b: ids[4] });
    stepKey(store, 'b', 1);
    expect(store.getState().frameKeys).toEqual({ a: ids[0], b: ids[4] });
    stepKey(store, 'a', -1);
    expect(store.getState().frameKeys).toEqual({ a: ids[0], b: ids[4] });
  });
});
