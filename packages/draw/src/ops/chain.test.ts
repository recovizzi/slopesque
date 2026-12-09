// « Enchaîner » (spec draw-app « Évolution : enchaîner »): a new step after the « Fin », a copy of it, on the frames
// after it first, then frames added at the end; the old « Fin » unchanged; the span stretched; 8 steps at most.
import { describe, expect, test } from 'vitest';
import { layerAt } from '../anim/motion.js';
import { animated, ids } from '../anim/test-support.js';
import { parseDocument } from '../document.js';
import { rect } from '../test-support.js';
import { evolving } from '../levels/test-support.js';
import { FULL_PROFILE } from '../profile.js';
import type { DrawDocument, Layer } from '../types.js';
import { chainMotion, chainRefusal, chainRoom, chainStart } from './chain.js';

const valid = (d: DrawDocument) => expect(parseDocument(JSON.parse(JSON.stringify(d)))).toMatchObject({ ok: true });

/** An animation of `n` frames with a rectangle moving from frame `a` to frame `b` (x + 300). */
function ball(n: number, a: number, b: number, patch: { locked?: boolean } = {}) {
  const d = animated(n);
  const f = ids(d);
  const l: Layer = { ...evolving(rect(d), f[a], f[b], { x: 400 }), ...patch };
  return { doc: { ...d, layers: [...d.layers, l] } as DrawDocument, l, f };
}

describe('chainMotion', () => {
  test('the frames after the « Fin » first: the timeline keeps its length', () => {
    const { doc, l, f } = ball(24, 0, 9);
    expect(chainStart(doc, l.id)).toEqual({ end: 9, after: 14, ms: 100, proposed: 9 });
    const r = chainMotion(doc, l.id, 6, 'linear', FULL_PROFILE);
    if (!r.ok) throw new Error('refused');
    expect(r.doc.timeline?.frames).toHaveLength(24);
    expect(r.end).toBe(f[15]);
    const keys = r.doc.layers.at(-1)!.motion!.keys;
    expect(keys.map(k => k.frame)).toEqual([f[0], f[9], f[15]]);
    expect(keys[1]).toMatchObject({ ease: 'linear', spin: 'cw', turns: 0 });
    expect(keys[2].pose).toEqual(keys[1].pose);
    valid(r.doc);
  });

  test('frames added at the end when too few follow; nothing jumps', () => {
    const { doc, l, f } = ball(10, 0, 9);
    const r = chainMotion(doc, l.id, 10, 'smooth', FULL_PROFILE);
    if (!r.ok) throw new Error('refused');
    const frames = r.doc.timeline!.frames;
    expect(frames).toHaveLength(20);
    expect(frames.slice(10).every(x => x.ms === 100)).toBe(true);
    const moved = r.doc.layers.at(-1)!;
    expect(layerAt(r.doc, moved, 9).t.x).toBeCloseTo(400);
    expect(layerAt(r.doc, moved, 19).t.x).toBeCloseTo(400);
    // the animated layer holds its last cell on the new frames
    const anim = r.doc.layers[0];
    expect(anim.kind === 'frames' && anim.cells[frames[15].id]).toEqual(
      doc.layers[0].kind === 'frames' && doc.layers[0].cells[f[9]],
    );
    valid(r.doc);
  });

  test('a span ending before the new « Fin » is stretched to it', () => {
    const b = ball(24, 0, 9);
    const { l, f } = b;
    const doc = {
      ...b.doc,
      layers: b.doc.layers.map(x => (x.id === l.id ? { ...x, span: { from: f[0], to: f[9] } } : x)),
    };
    const r = chainMotion(doc, l.id, 5, 'smooth', FULL_PROFILE);
    if (!r.ok) throw new Error('refused');
    expect(r.doc.layers.at(-1)!.span).toEqual({ from: f[0], to: f[14] });
  });

  test('past the timeline’s limits: refused; the room says how many fit', () => {
    const { doc, l } = ball(10, 0, 9);
    const start = chainStart(doc, l.id)!;
    expect(chainRoom(doc, start, FULL_PROFILE)).toBe(FULL_PROFILE.animation!.frames - 10);
    const r = chainMotion(doc, l.id, 1000, 'smooth', FULL_PROFILE);
    expect(r).toMatchObject({ ok: false, refusal: { kind: 'frames' } });
  });

  test('8 steps at most; a locked layer does not change', () => {
    const d = animated(12);
    const f = ids(d);
    const base = evolving(rect(d), f[0], f[1]);
    const keys = f.slice(0, 8).map(frame => ({ ...base.motion!.keys[0], frame }));
    const eight: Layer = { ...base, motion: { keys } };
    const doc = { ...d, layers: [...d.layers, eight] };
    expect(chainRefusal(doc, eight.id)).toEqual({ kind: 'steps', limit: 8 });
    expect(chainMotion(doc, eight.id, 2, 'smooth', FULL_PROFILE)).toMatchObject({ ok: false });
    const { doc: locked, l } = ball(10, 0, 5, { locked: true });
    expect(chainRefusal(locked, l.id)).toEqual({ kind: 'locked' });
    expect(chainMotion(locked, l.id, 2, 'smooth', FULL_PROFILE)).toMatchObject({ ok: true, doc: locked, end: null });
  });
});
