// The document v3 (openspec add-book-app, spec draw-app « Document v3 »): `pin` on every layer, always written, the
// « Fixe » format and the rich layer. A v2 project — the Dessin's own fixtures, its kept undo steps too — opens as v3,
// every layer of the tree and every stamp's element unpinned, nothing else changed; a pinned layer is alone and first
// in its level; a « Fixe » canvas has its host's size, its format never changed by « Format ».
import { describe, expect, it } from 'vitest';
import { emptyDocument, parseDocument } from './document.js';
import d1 from './fixtures/reflect-d1.json' with { type: 'json' };
import d1Comp from './fixtures/reflect-d1-comp.json' with { type: 'json' };
import d1Points from './fixtures/reflect-d1-points.json' with { type: 'json' };
import kept from './fixtures/reflect-kept.json' with { type: 'json' };
import u1 from './fixtures/reflect-u1.json' with { type: 'json' };
import eases from './fixtures/v2-motion-eases.json' with { type: 'json' };
import { keepHistory, restoreHistory } from './kept-history.js';
import { makeRich, makeText } from './layers.js';
import { treeLayers } from './levels/tree.js';
import { setFormat } from './ops/canvas.js';
import { addLayer, moveLayer, setPin } from './ops/layers.js';
import { FULL_PROFILE } from './profile.js';
import { DocumentSchema } from './schema.js';
import { blank, plus, rect, withRects } from './test-support.js';
import type { DrawDocument } from './types.js';
import { upgradeDocument } from './upgrade.js';

const json = (x: unknown) => JSON.parse(JSON.stringify(x)) as unknown;
/** A JSON value without `pin: null`. */
function unpinnedShape(x: unknown): unknown {
  if (Array.isArray(x)) return x.map(unpinnedShape);
  if (typeof x !== 'object' || x === null) return x;
  return Object.fromEntries(
    Object.entries(x).flatMap(([k, v]) => (k === 'pin' && v === null ? [] : [[k, unpinnedShape(v)]])),
  );
}
const allUnpinned = (d: DrawDocument) =>
  [...treeLayers(d.layers), ...Object.values(d.stamps).map(s => s.element)].every(l => l.pin === null);

const V2: [string, { v: number }][] = [
  ['reflect-d1', d1],
  ['reflect-d1-comp', d1Comp],
  ['reflect-d1-points', d1Points],
  ['reflect-u1', u1],
  ['reflect-kept', kept.doc],
  ['v2-motion-eases', eases],
];

describe.each(V2)('the v2 project %s', (_name, f) => {
  it('reads as v3, every layer of the tree and every stamp unpinned, nothing else changed', () => {
    expect(f.v).toBe(2);
    const stored = DocumentSchema.parse(upgradeDocument(structuredClone(f)));
    expect(stored.v).toBe(3);
    expect(allUnpinned(stored)).toBe(true);
    expect(unpinnedShape(json(stored))).toEqual({ ...(json(f) as object), v: 3 });
    const r = parseDocument(structuredClone(f));
    expect(r.ok && allUnpinned(r.doc)).toBe(true);
  });
});

describe('kept undo steps of a v2 project', () => {
  it('read back as v3 documents, unpinned, written again in steps of the same format', () => {
    const r = parseDocument(structuredClone(kept.doc));
    if (!r.ok) throw new Error(r.issues.join());
    const past = restoreHistory(r.doc, structuredClone(kept.steps), r.read);
    expect(past).toHaveLength(kept.steps.length);
    for (const s of past) {
      expect(s.doc.v).toBe(3);
      expect(allUnpinned(s.doc)).toBe(true);
    }
    const steps = keepHistory(r.doc, past, { budget: 1e9, has: () => true }).steps;
    expect(steps.every(s => s.v === 2)).toBe(true);
    const back = restoreHistory(r.doc, json(steps) as unknown[]);
    expect(back.map(s => json(s.doc))).toEqual(past.map(s => json(s.doc)));
  });
});

describe('a pinned layer', () => {
  it('is alone and first in its level; pinning another unpins it', () => {
    const d = withRects(3);
    const [a, b, c] = d.layers.map(l => l.id);
    const pinned = setPin(d, c, 'bottom');
    expect(pinned.layers.map(l => [l.id, l.pin])).toEqual([
      [c, 'bottom'],
      [a, null],
      [b, null],
    ]);
    expect(setPin(pinned, c, 'bottom')).toBe(pinned);
    const other = setPin(pinned, b, 'bottom');
    expect(other.layers.map(l => [l.id, l.pin])).toEqual([
      [b, 'bottom'],
      [c, null],
      [a, null],
    ]);
    const freed = setPin(other, b, null);
    expect(freed.layers.map(l => l.pin)).toEqual([null, null, null]);
    expect(setPin(freed, b, null)).toBe(freed);
    expect(setPin(d, 'nope', 'bottom')).toBe(d);
  });

  it('nothing goes under it: a move stops above it, it does not move; a new layer goes on top', () => {
    const d = withRects(3);
    const doc = setPin(d, d.layers[2].id, 'bottom');
    const [p, x, y] = doc.layers.map(l => l.id);
    expect(moveLayer(doc, y, 0).layers.map(l => l.id)).toEqual([p, y, x]);
    expect(moveLayer(doc, p, 2)).toBe(doc);
    const r = addLayer(doc, rect(doc), FULL_PROFILE);
    expect(r.ok && r.doc.layers[0].id).toBe(p);
    const under = addLayer(doc, { ...rect(doc), pin: 'bottom' }, FULL_PROFILE);
    expect(under.ok && under.doc.layers.map(l => l.pin)).toEqual(['bottom', null, null, null]);
  });

  it('opens only first in its level, never in a stamp', () => {
    const d = withRects(2);
    const doc = setPin(d, d.layers[1].id, 'bottom');
    expect(parseDocument(json(doc)).ok).toBe(true);
    const wrong = { ...doc, layers: [...doc.layers].reverse() };
    const r = parseDocument(json(wrong));
    expect(!r.ok && r.issues.join()).toMatch(/layers\[1\]: pinned at the bottom, not first/);
    expect(parseDocument(json({ ...doc, layers: doc.layers.map(l => ({ ...l, pin: 'top' })) })).ok).toBe(false);
  });
});

describe('the « Fixe » format', () => {
  it('has its host’s size, as given (whole pixels, never capped), and « Format » never changes it', () => {
    const size = { width: 2551.2, height: 2551.2 };
    const d = emptyDocument({ format: 'fixed', background: null, animated: false, size }, FULL_PROFILE);
    expect(d.canvas).toMatchObject({ format: 'fixed', width: 2551, height: 2551 });
    expect(d.v).toBe(3);
    expect(parseDocument(json(d)).ok).toBe(true);
    expect(setFormat(d, 'square', FULL_PROFILE)).toBe(d);
    expect(setFormat(blank(), 'fixed', FULL_PROFILE)).toEqual(blank());
    expect(FULL_PROFILE.formats).not.toContain('fixed');
  });
});

describe('the rich layer', () => {
  it('opens with its text, alignment, fitting and picture; its picture an asset of the document', () => {
    const d = blank();
    const text = { v: 1, dialect: 'book', content: [{ type: 'paragraph', attrs: { align: null, leading: null } }] };
    const l = makeRich(d, { w: 300, h: 200, doc: text, valign: 'center' }, { x: 100, y: 100 });
    expect(l).toMatchObject({ kind: 'rich', pin: null, motion: null, fit: { on: true, scale: 1 }, picture: null });
    expect(parseDocument(json({ ...d, layers: [l] })).ok).toBe(true);
    const missing = { ...l, picture: 'a'.repeat(64), pictureKey: 'k' };
    const r = parseDocument(json({ ...d, layers: [missing] }));
    expect(r.ok).toBe(false);
    expect(parseDocument(json({ ...d, layers: [{ ...l, valign: 'middle' }] })).ok).toBe(false);
    expect(parseDocument(json({ ...d, layers: [{ ...l, fit: { on: true, scale: 2 } }] })).ok).toBe(false);
  });
});

describe('a text written before text boxes', () => {
  /** A text as it was stored: `boxWidth: null`, no `box`. */
  const old = (l: Record<string, unknown>) => {
    const { box: _box, ...rest } = l;
    return { ...rest, boxWidth: null };
  };

  it('reads as a point text (`box: null`) in a v2 document, the same object once read; a v3 one is refused', () => {
    const d = blank();
    const text = makeText(
      d,
      { text: 'Bonne nuit', font: 'caveat', size: 40, weight: 400, italic: false, align: 'left' },
      { x: 9, y: 9 },
    );
    const stored = { ...(json(plus(d, text)) as DrawDocument), layers: [old(json(text) as Record<string, unknown>)] };
    const v2 = { ...stored, v: 2 };
    const r = parseDocument(structuredClone(v2));
    if (!r.ok) throw new Error(r.issues.join());
    expect(r.doc.layers[0]).toMatchObject({ kind: 'text', box: null });
    expect(r.doc.layers[0]).not.toHaveProperty('boxWidth');
    const once = upgradeDocument(v2);
    expect(upgradeDocument(once)).toBe(once);
    expect(upgradeDocument(stored)).toBe(stored);
    expect(parseDocument(structuredClone(stored)).ok).toBe(false);
    const current = json(plus(d, text));
    expect(upgradeDocument(current)).toBe(current);
  });

  it('an evolution’s text steps too, in a v2 document; a v3 one given back as it is', () => {
    const pose = { kind: 'text', text: 'a', boxWidth: null };
    const layer = {
      kind: 'text',
      box: null,
      pin: null,
      motion: {
        keys: [
          { frame: 'f', pose },
          { frame: 'g', pose },
        ],
      },
    };
    const out = upgradeDocument({ v: 2, layers: [layer], stamps: {} }) as {
      layers: { motion: { keys: { pose: unknown }[] } }[];
    };
    expect(out.layers[0].motion.keys.map(k => k.pose)).toEqual([
      { kind: 'text', text: 'a', box: null },
      { kind: 'text', text: 'a', box: null },
    ]);
    const v3 = { v: 3, layers: [layer], stamps: {} };
    expect(upgradeDocument(v3)).toBe(v3);
  });
});
