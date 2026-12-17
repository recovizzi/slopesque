// Old projects (add-draw-motion task 2.3, spec « Document v2 et anciens projets »): REAL v1 documents and kept
// histories, made by the v1 model as merged (fixtures/v1-*.json: a still picture with every kind of layer, effects
// and a mask; an animation with delays, blank, source and flattened cells, stamps over / under / erase shared by
// cells, an imported source, a span, frames reversed) open migrated, show each frame exactly as v1 did (its recipe,
// `motion: null` aside), and their kept steps undo one by one, at the project's level.
import { describe, expect, it } from 'vitest';
import { parseDocument } from './document.js';
import { frameRecipe, stillRecipe } from './anim/recipe.js';
import { createHistory, projectSnapshot, undo } from './history.js';
import { keepHistory, restoreHistory } from './kept-history.js';
import { FULL_PROFILE } from './profile.js';
import type { DrawDocument } from './types.js';
import { upgradeDocument } from './upgrade.js';
import still from './fixtures/v1-still.json' with { type: 'json' };
import animated from './fixtures/v1-animated.json' with { type: 'json' };

interface V1Fixture {
  doc: unknown;
  /** As a host stored them: the newest first. */
  steps: unknown[];
  /** The documents those steps give back, older first. */
  past: unknown[];
  /** The v1 recipe of each frame, by frame id. */
  recipes: Record<string, unknown>;
}
const fixtures: [string, V1Fixture][] = [
  ['still', still],
  ['animated', animated],
];

/** A JSON value without the fields v2 and v3 add (`motion: null`, `reveal: null`, `pin: null`), a text's `box: null`
 *  read back as the `boxWidth: null` it was. */
function v1Shape(x: unknown): unknown {
  if (Array.isArray(x)) return x.map(v1Shape);
  if (typeof x !== 'object' || x === null) return x;
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(x))
    if (k === 'box' && v === null) out.boxWidth = null;
    else if (!((k === 'motion' || k === 'reveal' || k === 'pin') && v === null)) out[k] = v1Shape(v);
  return out;
}

function opened(f: V1Fixture): DrawDocument {
  const r = parseDocument(structuredClone(f.doc));
  if (!r.ok) throw new Error(r.issues.join('\n'));
  return r.doc;
}

describe.each(fixtures)('a v1 project (%s)', (_name, f) => {
  it('opens as v3, every layer and stamp with `motion: null` and `pin: null`, nothing else changed', () => {
    const doc = opened(f);
    expect(doc.v).toBe(3);
    expect(doc.layers.every(l => l.motion === null && l.pin === null)).toBe(true);
    expect(Object.values(doc.stamps).every(s => s.element.motion === null)).toBe(true);
    expect(v1Shape(doc)).toEqual({ ...(f.doc as object), v: 3 });
  });

  it('shows each frame exactly as v1 did', () => {
    const doc = opened(f);
    const ids = doc.timeline?.frames.map(fr => fr.id) ?? [];
    expect(ids.length > 0).toBe(Object.keys(f.recipes).length > 0);
    for (const id of ids) expect(v1Shape(JSON.parse(JSON.stringify(frameRecipe(doc, id))))).toEqual(f.recipes[id]);
    if (!doc.timeline) expect(stillRecipe(doc).steps.map(s => s.kind === 'layer' && s.layer)).toEqual(doc.layers);
  });

  it('its kept steps read back at the project, migrated, and undo one by one', () => {
    const doc = opened(f);
    const past = restoreHistory(doc, structuredClone(f.steps));
    expect(past).toHaveLength(f.past.length);
    expect(past.map(p => p.level)).toEqual(past.map(() => []));
    past.forEach((p, i) => expect(v1Shape(p.doc)).toEqual({ ...(f.past[i] as object), v: 3 }));
    let h = createHistory(doc, FULL_PROFILE.limits, past);
    for (let i = past.length - 1; i >= 0; i--) {
      const move = undo(h);
      h = move.history;
      expect(h.present.doc).toBe(past[i].doc);
      expect(move.level).toEqual([]);
    }
    expect(undo(h).history).toBe(h);
  });

  it('saved again, its steps are written in v2 (new keys) and read back the same', () => {
    const doc = opened(f);
    const past = restoreHistory(doc, structuredClone(f.steps));
    const kept = keepHistory(doc, past, { budget: Infinity, has: () => true });
    expect(kept.steps.every(s => s.v === 2 && s.level.length === 0)).toBe(true);
    const keys = new Set((f.steps as { key: string }[]).map(s => s.key));
    expect(kept.steps.some(s => keys.has(s.key))).toBe(false);
    const again = restoreHistory(doc, structuredClone(kept.steps));
    expect(again.map(p => p.doc)).toEqual(past.map(p => p.doc));
    // read back in v2, nothing to encode again: the same keys
    expect(keepHistory(doc, again, { budget: Infinity, has: () => true }).steps.map(s => s.key)).toEqual(
      kept.steps.map(s => s.key),
    );
  });
});

describe('upgradeDocument', () => {
  const v1 = animated.doc;

  it('is pure and idempotent: a v3 document, or anything else, as it is; v1 read twice: the same object', () => {
    const once = upgradeDocument(v1);
    expect(upgradeDocument(once)).toBe(once);
    expect(upgradeDocument(v1)).toBe(once);
    expect(v1.v).toBe(1); // untouched
    for (const x of [null, 3, 'x', [], { v: 3 }, { v: 4 }]) expect(upgradeDocument(x)).toBe(x);
  });

  it('shares structure: a layer that has its `motion` is kept, a v1 layer read twice is the same v3 layer', () => {
    const doc = opened({ ...animated, doc: v1 });
    const [a, b] = doc.layers;
    const mixed = { ...doc, v: 1, layers: [a, v1.layers[1]] };
    const out = upgradeDocument(mixed) as DrawDocument;
    expect(out.layers[0]).toBe(a);
    expect(out.layers[1]).toEqual(b);
    expect((upgradeDocument({ ...mixed }) as DrawDocument).layers[1]).toBe(out.layers[1]);
    expect(out.stamps).toBe(doc.stamps); // every element already had its motion
  });

  it('a damaged v1 document stays refused, its problems said', () => {
    const r = parseDocument({ ...v1, layers: [{ ...v1.layers[0], opacity: 2 }] });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.issues.join()).toMatch(/layers\.0\.opacity/);
    expect(parseDocument({ ...v1, v: 4 }).ok).toBe(false);
  });

  it('a history started from a v1 present keeps the project level', () => {
    const doc = opened({ ...still, doc: still.doc });
    expect(createHistory(doc, FULL_PROFILE.limits).present).toEqual(projectSnapshot(doc));
  });
});
