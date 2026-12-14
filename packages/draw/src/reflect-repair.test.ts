// Projects saved by an earlier build whose evolving layer no longer reflects its first step (openspec add-draw-motion,
// decision 40): fixtures/reflect-*.json were made by that build through the editor's store — a move and a turn on the
// « Début » frame (d1), the Points tool there (d1-points), a move on the Début inside a composition (d1-comp), an
// evolving layer copied on frame 5 then pasted after its original was deleted (u1), and a project with its kept undo
// steps, two of them broken (kept). Each opens, repaired as it is read, losslessly: the layer as it was (what every
// frame up to the Début showed), its Début étape set to it exactly as the editor now settles an edit there, every
// other étape kept, the frames between computed again.
import { describe, expect, it } from 'vitest';
import { frameView, settleFrameEdit } from './anim/frame-edit.js';
import { layerAt } from './anim/motion.js';
import { poseOf, reflectsStart, withMotion } from './anim/pose.js';
import { parseDocument } from './document.js';
import d1 from './fixtures/reflect-d1.json' with { type: 'json' };
import d1Comp from './fixtures/reflect-d1-comp.json' with { type: 'json' };
import d1Points from './fixtures/reflect-d1-points.json' with { type: 'json' };
import kept from './fixtures/reflect-kept.json' with { type: 'json' };
import u1 from './fixtures/reflect-u1.json' with { type: 'json' };
import { keepHistory, restoreHistory } from './kept-history.js';
import { levelView } from './levels/lens.js';
import { treeLayers } from './levels/tree.js';
import { DocumentSchema } from './schema.js';
import type { DrawDocument, Layer } from './types.js';
import { upgradeDocument } from './upgrade.js';

const json = (x: unknown) => JSON.parse(JSON.stringify(x)) as unknown;
/** The fixture opened by the model (its issues thrown when it is refused). */
function opened(x: unknown) {
  const r = parseDocument(structuredClone(x));
  if (!r.ok) throw new Error(r.issues.join('; '));
  return r;
}
/** The fixture as stored (read in the current version): schema-valid, nothing repaired. */
const stored = (x: unknown): DrawDocument => DocumentSchema.parse(upgradeDocument(structuredClone(x)));
const evolvingOf = (doc: DrawDocument) => treeLayers(doc.layers).filter(l => l.motion);
const byId = (doc: DrawDocument, id: string) => treeLayers(doc.layers).find(l => l.id === id)!;
const withoutMotion = ({ motion: _m, ...rest }: Layer) => rest;
/** Every evolving layer of the document reflects its first step, and its JSON opens again as it is. */
function sound(doc: DrawDocument) {
  for (const l of evolvingOf(doc)) expect(reflectsStart(l)).toBe(true);
  const again = parseDocument(json(doc));
  expect(again.ok && json(again.doc)).toEqual(json(doc));
}

/** What the editor writes now for the same edit on the Début frame of the level at `path`: the stored layers, made
 *  from their Début reflected, settled on frame `index`. */
function settledByEditor(doc: DrawDocument, path: string[], ids: string[], index = 0): DrawDocument {
  const level = levelView(doc, path)!;
  const before = { ...level, layers: level.layers.map(l => (ids.includes(l.id) ? withMotion(l, l.motion) : l)) };
  const frame = frameView(before, index);
  const result = { ...frame, layers: frame.layers.map(l => (ids.includes(l.id) ? byId(doc, l.id) : l)) };
  const r = settleFrameEdit(before, result, { index, scope: 'frame', turned: null });
  if (!r.ok) throw new Error('refused');
  return r.doc;
}

describe('an edit on the Début saved unsettled', () => {
  it('a move and a turn: the Début étape takes the layer, every other étape and the layer itself kept', () => {
    const was = stored(d1);
    const { doc } = opened(d1);
    sound(doc);
    const [a, b] = evolvingOf(was);
    for (const l of [a, b]) {
      const now = byId(doc, l.id);
      expect(withoutMotion(now)).toEqual(withoutMotion(l));
      expect(now.motion!.keys[0].pose).toEqual(poseOf(l));
      expect(now.motion!.keys.slice(1)).toEqual(l.motion!.keys.slice(1));
      expect(now.motion!.keys[0].frame).toBe(l.motion!.keys[0].frame);
      expect(now.motion!.keys[0].ease).toBe(l.motion!.keys[0].ease);
    }
    expect(byId(doc, a.id).motion!.keys.map(k => [k.pose.t.x, k.pose.t.y])).toEqual([
      [100, 160],
      [280, 100],
    ]);
    // what the frames show: the Début as it was seen, the passage computed again from it
    expect(withoutMotion(layerAt(doc, byId(doc, a.id), 0))).toEqual(withoutMotion(byId(was, a.id)));
    expect(layerAt(doc, byId(doc, a.id), 3).t.y).toBeCloseTo(140);
    expect(byId(doc, b.id).motion!.keys.map(k => [k.pose.t.rotation, k.spin, k.turns])).toEqual([
      [30, 'cw', 0],
      [90, 'cw', 0],
    ]);
    expect(layerAt(doc, byId(doc, b.id), 3).t.rotation).toBeCloseTo(50);
    const editor = settledByEditor(was, [], [a.id, b.id]);
    expect(evolvingOf(doc)).toEqual(evolvingOf(editor));
  });

  it('the Points tool: the layer stays a vector, every étape a vector, the Début its paths', () => {
    const was = stored(d1Points);
    const { doc } = opened(d1Points);
    sound(doc);
    const l = evolvingOf(was).find(x => x.kind === 'vector')!;
    const now = byId(doc, l.id);
    expect(withoutMotion(now)).toEqual(withoutMotion(l));
    expect(now.motion!.keys.map(k => k.pose.kind)).toEqual(['vector', 'vector']);
    expect(now.motion!.keys[0].pose).toEqual(poseOf(l));
    expect(evolvingOf(doc)).toEqual(evolvingOf(settledByEditor(was, [], [l.id])));
  });

  it('inside a composition: repaired at its level', () => {
    const was = stored(d1Comp);
    const { doc } = opened(d1Comp);
    sound(doc);
    const comp = was.layers.find(l => l.kind === 'comp')!;
    const [l] = evolvingOf(was);
    const now = byId(doc, l.id);
    expect(withoutMotion(now)).toEqual(withoutMotion(l));
    expect(now.motion!.keys.map(k => [k.pose.t.x, k.pose.t.y])).toEqual([
      [l.t.x, l.t.y],
      [l.motion!.keys[1].pose.t.x, l.motion!.keys[1].pose.t.y],
    ]);
    const editor = settledByEditor(was, [comp.id], [l.id]);
    expect(now).toEqual(editor.layers.find(x => x.id === l.id));
    expect(levelView(doc, [comp.id])!.layers.find(x => x.id === l.id)).toBe(now);
  });
});

describe('an evolving layer pasted where nothing else evolved', () => {
  it('its Début étape takes the pasted state the Début frame showed; the Fin and the layer kept', () => {
    const was = stored(u1);
    const { doc } = opened(u1);
    sound(doc);
    const [l] = evolvingOf(was);
    const now = byId(doc, l.id);
    expect(withoutMotion(now)).toEqual(withoutMotion(l));
    expect(now.motion!.keys.map(k => k.pose.t.x)).toEqual([l.t.x, l.motion!.keys[1].pose.t.x]);
    expect(now.motion!.keys.slice(1)).toEqual(l.motion!.keys.slice(1));
    expect(withoutMotion(layerAt(doc, now, 0))).toEqual(withoutMotion(l));
    expect(evolvingOf(doc)).toEqual(evolvingOf(settledByEditor(was, [], [l.id])));
  });
});

describe('the kept undo steps of such a project', () => {
  it('every step opens repaired; the steps between sound documents keep their keys', () => {
    const r = opened(kept.doc);
    expect(r.read).not.toBe(r.doc);
    const past = restoreHistory(r.doc, kept.steps, r.read);
    expect(past).toHaveLength(kept.steps.length);
    for (const s of past) sound(s.doc);
    const a = evolvingOf(r.doc)[0].id;
    const debut = (d: DrawDocument) => byId(d, a).motion!.keys[0].pose.t;
    expect(past.map(s => [debut(s.doc).x, debut(s.doc).y])).toEqual([
      [100, 100],
      [100, 100],
      [100, 100],
      [100, 160],
      [140, 160],
    ]);
    expect(debut(r.doc)).toMatchObject({ x: 140, y: 160 });
    // the next save: the steps from a repaired document encoded again, the others as they were
    const steps = keepHistory(r.doc, past, { budget: 1e9, has: () => true }).steps;
    expect(steps.map(s => s.key).slice(3)).toEqual(kept.steps.map(s => s.key).slice(3));
    for (const [i, s] of steps.slice(0, 3).entries()) expect(s.key).not.toBe(kept.steps[i].key);
    const back = restoreHistory(r.doc, json(steps) as unknown[]);
    expect(back.map(s => json(s.doc))).toEqual(past.map(s => json(s.doc)));
  });
});
