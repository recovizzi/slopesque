// The undo steps kept with a work (kept-history.ts): differences only, blobs named once, the oldest dropped past the
// budget, read back step by step (the first unreadable one ends the chain), shared like the editor's snapshots.
import { describe, expect, it } from 'vitest';
import { createHistory, projectSnapshot, push, undo, type Snapshot } from './history.js';
import { keepHistory, restoreHistory, type KeptStep } from './kept-history.js';
import { addFrame } from './anim/frames.js';
import { ids } from './anim/test-support.js';
import { compAt, withinLevel } from './levels/lens.js';
import { pruneAssets } from './levels/tree.js';
import { nested } from './levels/test-support.js';
import type { OpResult } from './op-result.js';
import { addInkStroke, type NewInkStroke } from './ops/ink.js';
import { moveLayer, removeLayers, renameLayer, translateLayers } from './ops/layers.js';
import { FULL_PROFILE } from './profile.js';
import { blank, blob, withImage, withRects } from './test-support.js';
import type { DrawDocument } from './types.js';

const ALL = { budget: Infinity, has: () => true };
/** As stored and read back (IndexedDB clones it). */
const stored = (steps: KeptStep[]): unknown[] => structuredClone(steps);
const deltas = (steps: KeptStep[]) => steps.map(s => s.delta);
/** Snapshots at the project's level. */
const at = (docs: DrawDocument[]): Snapshot[] => docs.map(projectSnapshot);
const docsOf = (past: Snapshot[]) => past.map(p => p.doc);

const zig = (x: number): NewInkStroke => ({
  pts: [x, 10, x + 20, 30, x + 40, 10, x + 60, 30, x + 80, 10],
  size: 8,
  colour: '#112233ff',
  smoothing: 0.5,
  thinning: 0.55,
});

/** The documents after each of `n` brush strokes in one ink layer, the first one blank. */
function strokes(n: number, start = blank()): DrawDocument[] {
  const docs = [start];
  let layer: string | null = null;
  for (let i = 0; i < n; i++) {
    const r = addInkStroke(docs[docs.length - 1], zig(i * 5), { layer, fresh: false }, FULL_PROFILE);
    if (!r.ok) throw new Error('refused');
    layer ??= r.layer;
    docs.push(r.doc);
  }
  return docs;
}

describe('kept history', () => {
  it('keeps the steps as differences and gives them back, the untouched layers shared', () => {
    const d0 = withRects(3);
    const [a, b] = d0.layers.map(l => l.id);
    const d1 = translateLayers(d0, [a], 10, 0);
    const d2 = renameLayer(d1, b, 'Toit');
    const d3 = translateLayers(d2, [a], 0, 5);
    const k = keepHistory(d3, at([d0, d1, d2]), ALL);
    expect(k.steps).toHaveLength(3);
    for (const s of deltas(k.steps)) {
      // one layer changed per step: only it, under `layers`
      expect(s).toMatchObject({ k: 'o', drop: [] });
      expect(s.k === 'o' && Object.keys(s.set)).toEqual(['layers']);
      const layers = s.k === 'o' ? s.set.layers : null;
      expect(layers?.k === 'l' && Object.keys(layers.set)).toHaveLength(1);
    }
    const past = docsOf(restoreHistory(d3, stored(k.steps)));
    expect(past).toEqual([d0, d1, d2]);
    expect(past[2].layers[2]).toBe(d3.layers[2]); // never changed: the present's own object
    expect(past[0].layers[1]).toBe(past[1].layers[1]); // the same between two kept steps
  });

  it('a layer added, deleted, moved; the canvas changed: the order and the fields come back', () => {
    const d0 = withRects(3);
    const [a, , c] = d0.layers.map(l => l.id);
    const d1 = moveLayer(d0, c, 0);
    const d2 = removeLayers(d1, [a]);
    const d3 = { ...d2, canvas: { ...d2.canvas, width: 500 }, palette: { ...d2.palette, primary: '#ff0000ff' } };
    const d4 = withImage(d3, 'a', 100);
    const k = keepHistory(d4, at([d0, d1, d2, d3]), ALL);
    expect(docsOf(restoreHistory(d4, stored(k.steps)))).toEqual([d0, d1, d2, d3]);
    const [s0, s1] = deltas(k.steps);
    expect(s0.k === 'o' && s0.set.assets).toEqual({ k: 'o', set: {}, drop: [blob('a')] });
    expect(s1.k === 'o' && Object.keys(s1.set).sort()).toEqual(['canvas', 'palette']);
  });

  it('ten brush strokes cost about a stroke each (the layer re-centred: its strokes moved); ten layers their order', () => {
    const docs = strokes(11);
    const present = docs[11];
    const k = keepHistory(present, at(docs.slice(1, 11)), ALL);
    expect(k.steps).toHaveLength(10);
    const stroke = present.layers[0].kind === 'ink' ? JSON.stringify(present.layers[0].strokes[0]).length : 0;
    expect(k.bytes / 10).toBeLessThan(stroke + 80 * 11); // the stroke gone, each other one's move
    expect(docsOf(restoreHistory(present, stored(k.steps)))).toEqual(docs.slice(1, 11));
    const layers = [withRects(0)];
    for (let i = 1; i <= 10; i++) layers.push(withRects(1, layers[i - 1]));
    const added = keepHistory(layers[10], at(layers.slice(0, 10)), ALL);
    expect(added.bytes).toBeLessThan(10 * 200); // each step: the ids in order
    expect(docsOf(restoreHistory(layers[10], stored(added.steps)))).toEqual(layers.slice(0, 10));
  });

  it('a picture in every step is counted once, and only when the present no longer has it', () => {
    const photo = withImage(withRects(1), 'c', 2_000_000);
    const id = photo.layers[0].id;
    const docs = [photo];
    for (let i = 0; i < 10; i++) docs.push(translateLayers(docs[i], [id], 1, 0));
    const kept = keepHistory(docs[10], at(docs.slice(0, 10)), ALL);
    expect(kept.blobs.size).toBe(0); // the present has it
    expect(kept.bytes).toBeLessThan(10_000);
    const gone = removeLayers(
      { ...docs[10], assets: {} },
      docs[10].layers.filter(l => l.kind === 'image').map(l => l.id),
    );
    const without = keepHistory(gone, at(docs.slice(1)), ALL);
    expect([...without.blobs]).toEqual([blob('c')]);
    expect(without.bytes).toBeGreaterThan(2_000_000);
    expect(without.bytes).toBeLessThan(2_020_000);
  });

  it('a step keeps the blobs it references, never one it merely lists (an asset nothing referenced then)', () => {
    const photo = withImage(withRects(1), 'c', 1000);
    const gone = pruneAssets(removeLayers(photo, [photo.layers.at(-1)!.id]));
    expect(gone.assets).toEqual({});
    const kept = keepHistory(gone, at([photo]), { budget: Infinity, has: () => true });
    expect([...kept.blobs]).toEqual([blob('c')]); // undo brings the picture back: its blob stays
    expect(docsOf(restoreHistory(gone, stored(kept.steps)))).toEqual([photo]);
    const listed = { ...withRects(1), assets: photo.assets }; // an orphan record, its blob long gone
    const later = keepHistory(gone, at([listed]), { budget: Infinity, has: () => false });
    expect(later.steps).toHaveLength(1);
    expect(later.blobs.size).toBe(0);
  });

  it('past the budget the oldest steps drop; a missing blob ends the history there; nothing refused', () => {
    const docs = strokes(6);
    const all = keepHistory(docs[6], at(docs.slice(0, 6)), ALL);
    const newest = all.steps[0];
    const some = keepHistory(docs[6], at(docs.slice(0, 6)), { budget: all.bytes - 1, has: () => true });
    expect(some.steps.length).toBe(5);
    expect(some.steps[0]).toBe(newest);
    expect(docsOf(restoreHistory(docs[6], stored(some.steps)))).toEqual(docs.slice(1, 6));
    expect(keepHistory(docs[6], at(docs.slice(0, 6)), { budget: 0, has: () => true }).steps).toEqual([]);
    const img = withImage(blank(), 'd', 10);
    const later = { ...blank(), palette: { ...img.palette, primary: '#00ff00ff' } };
    expect(keepHistory(later, at([blank(), img]), { budget: Infinity, has: () => false }).steps).toEqual([]);
  });

  it('encodes only the step next to the present again, its key new, the others’ kept; read back, none', () => {
    const docs = strokes(4);
    const first = keepHistory(docs[3], at(docs.slice(0, 3)), ALL).steps;
    const again = keepHistory(docs[4], at(docs.slice(0, 4)), ALL).steps;
    expect(again).toHaveLength(4);
    again.slice(1).forEach((step, i) => expect(step).toBe(first[i])); // the older steps: the same objects
    expect(new Set(again.map(st => st.key)).size).toBe(4);
    const back = restoreHistory(docs[4], stored(again));
    expect(keepHistory(docs[4], back, ALL).steps.map(st => st.key)).toEqual(again.map(st => st.key));
  });

  it('what cannot be read is left out: the rest of the chain from the first bad step, or all', () => {
    const docs = strokes(3);
    const k = stored(keepHistory(docs[3], at(docs.slice(0, 3)), ALL).steps);
    const step = (delta: unknown) => ({ key: 'x', v: 2, level: [], delta });
    expect(docsOf(restoreHistory(docs[3], [k[0], step({ k: 'o', set: 7, drop: [] }), k[2]]))).toEqual([docs[2]]);
    const invalid = step({ k: 'o', set: { canvas: { k: 'v', v: null } }, drop: [] });
    expect(restoreHistory(docs[3], [invalid, k[1]])).toEqual([]); // fits, but the model refuses what it makes
    expect(
      restoreHistory(docs[3], [step({ k: 'o', set: { layers: { k: 'l', order: ['x'], set: {} } }, drop: [] })]),
    ).toEqual([]);
    expect(restoreHistory(docs[3], [{ ...(k[0] as object), v: 3 }])).toEqual([]);
    expect(restoreHistory(docs[3], [{ ...(k[0] as object), level: 'x' }])).toEqual([]);
    expect(restoreHistory(docs[3], ['garbage', k[0]])).toEqual([]);
    expect(restoreHistory(docs[3], [null])).toEqual([]);
  });

  it('a history started from kept steps undoes them one by one, bounded by the profile', () => {
    const docs = strokes(12);
    const past = restoreHistory(docs[12], stored(keepHistory(docs[12], at(docs.slice(2, 12)), ALL).steps));
    let h = createHistory(docs[12], FULL_PROFILE.limits, past);
    for (let i = 11; i >= 2; i--) {
      h = undo(h).history;
      expect(h.present.doc).toEqual(docs[i]);
    }
    expect(undo(h).history).toBe(h);
    expect(createHistory(docs[12], { history: 3, historyBytes: 1e9 }, past).past).toEqual(past.slice(-3));
    expect(push(h, docs[0], []).past).toHaveLength(1);
  });
});

describe('kept history v2 (add-draw-motion § 2, § 10)', () => {
  it('a change inside a composition costs its path: the lists inside it are matched by id; its level comes back', () => {
    const { doc, path } = nested(2, 3);
    const within = (d: DrawDocument, p: readonly string[], f: (v: DrawDocument) => DrawDocument | OpResult) => {
      const r = withinLevel(d, p, f, FULL_PROFILE);
      if (!r.ok) throw new Error('refused');
      return r.doc;
    };
    const d1 = within(doc, path, v => translateLayers(v, [v.layers[0].id], 3, 0));
    const d2 = within(d1, path.slice(0, 1), v => addFrame(v, ids(v)[0], FULL_PROFILE));
    const d3 = translateLayers(d2, [d2.layers[0].id], 1, 1);
    const k = keepHistory(
      d3,
      [
        { doc, level: path },
        { doc: d1, level: path.slice(0, 1) },
        { doc: d2, level: [] },
      ],
      ALL,
    );
    expect(k.steps.map(st => st.level)).toEqual([[], path.slice(0, 1), path]);
    // d1 from d2: the outer composition's frame list, by id
    const outer = k.steps[1].delta;
    const top = outer.k === 'o' && outer.set.layers.k === 'l' ? outer.set.layers.set[path[0]] : null;
    expect(top?.k === 'o' && Object.keys(top.set)).toEqual(['timeline']);
    const frames = top?.k === 'o' && top.set.timeline.k === 'o' ? top.set.timeline.set.frames : null;
    expect(frames?.k === 'l' && frames.order).toEqual(compAt(d1, path.slice(0, 1))!.timeline.frames.map(f => f.id));
    expect(frames?.k === 'l' && frames.set).toEqual({});
    // doc from d1: one layer three levels down, nothing else
    expect(JSON.stringify(k.steps[2].delta).length).toBeLessThan(400);
    const back = restoreHistory(d3, stored(k.steps));
    expect(back.map(p => p.level)).toEqual([path, path.slice(0, 1), []]);
    expect(back.map(p => p.doc)).toEqual([doc, d1, d2]);
    expect(compAt(back[1].doc, path.slice(0, 1))!.layers[0]).toBe(compAt(d3, path.slice(0, 1))!.layers[0]);
  });

  it('the same pair at another level is encoded again', () => {
    const docs = strokes(2);
    const a = keepHistory(docs[2], at(docs.slice(0, 2)), ALL).steps;
    const b = keepHistory(
      docs[2],
      [docs[0], docs[1]].map(doc => ({ doc, level: ['c'] })),
      ALL,
    ).steps;
    expect(b[0].key).not.toBe(a[0].key);
    expect(b[0].level).toEqual(['c']);
  });
});
