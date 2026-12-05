// The undo steps kept with a work (openspec add-draw-app « Annuler et rétablir », design.md § 3): the newest
// `limits.keptHistory` steps of the past (never the redos), kept compactly as a chain of differences going back from
// the present. A step holds only what differs from the step after it (the newer one; the present for the newest),
// found by reference (delta.ts): the snapshots share every part a change did not touch, so a moved layer costs its
// transform, a layer added its place in the order — never the other layers, strokes or paths (lists of objects with
// an id are matched by id: layers, strokes, paths, frames). Blobs stay with the work, shared by id: a step only names
// them in its assets, so a picture in ten steps is one blob. Its weight: each step's JSON, plus the blobs only the
// kept steps need, each once; past the budget (the project's 40 MB less the present), the oldest steps drop: a save
// is never refused for its history.
//
// Incremental: each step has a key, stable while its two snapshots live (memoised per snapshot), so a save 1 s after
// each change encodes — and its host writes — only the step next to the present; an undo writes none. Decoding checks
// each document it rebuilds with the model, its untouched parts shared with the newer one as in the editor, and
// remembers each step under its key; the first step that doesn't read ends the chain (the older ones are differences
// from it), silently.
import { applyDelta, BAD, delta, type Delta } from './delta.js';
import { parseDocument } from './document.js';
import { newId } from './ids.js';
import type { BlobId, DrawDocument } from './types.js';

/** A step as a host stores it (one record each): its key, the format, the delta from the newer document to its own. */
export interface KeptStep {
  key: string;
  v: 1;
  delta: Delta;
}

export interface KeptEncoding {
  /** The newest first. */
  steps: KeptStep[];
  /** The blobs the kept steps need that the present doesn't reference (kept with the work, never copied). */
  blobs: ReadonlySet<BlobId>;
  /** The steps' JSON and those blobs, in bytes. */
  bytes: number;
}

const encoder = new TextEncoder();
const NOTHING: Delta = { k: 'o', set: {}, drop: [] };
const isDocument = (x: unknown): x is DrawDocument => parseDocument(x).ok;

interface Encoded {
  newer: DrawDocument;
  step: KeptStep;
  bytes: number;
}
/** Each snapshot's step, from the newer snapshot it was encoded against (immutable documents: the same pair, the
 *  same step, the same key). */
const memo = new WeakMap<DrawDocument, Encoded>();
const remember = (newer: DrawDocument, older: DrawDocument, step: KeptStep): Encoded => {
  const e = { newer, step, bytes: encoder.encode(JSON.stringify(step.delta)).length };
  memo.set(older, e);
  return e;
};
function encoded(newer: DrawDocument, older: DrawDocument): Encoded {
  const m = memo.get(older);
  if (m?.newer === newer) return m;
  return remember(newer, older, { key: newId(), v: 1, delta: delta(newer, older) ?? NOTHING });
}

export interface KeepOptions {
  /** The bytes the kept steps may take (the project's budget less the present's weight). */
  budget: number;
  /** The blob is at hand (given or already stored); a step needing a missing one ends the history there. */
  has(id: BlobId): boolean;
}

/** The steps of `past` (older first, as the history has them) kept with `present`: the newest that fit the budget. */
export function keepHistory(present: DrawDocument, past: readonly DrawDocument[], o: KeepOptions): KeptEncoding {
  const steps: KeptStep[] = [];
  const blobs = new Set<BlobId>();
  let bytes = 0;
  let newer = present;
  for (let i = past.length - 1; i >= 0; i--) {
    const older = past[i];
    const e = encoded(newer, older);
    const extra = Object.entries(older.assets).filter(([id]) => !Object.hasOwn(present.assets, id) && !blobs.has(id));
    if (extra.some(([id]) => !o.has(id))) break;
    const cost = e.bytes + extra.reduce((n, [, a]) => n + a.bytes, 0);
    if (bytes + cost > o.budget) break;
    bytes += cost;
    for (const [id] of extra) blobs.add(id);
    steps.push(e.step);
    newer = older;
  }
  return { steps, blobs, bytes };
}

/** A stored step read back (null: not one of ours). */
function readStep(x: unknown): KeptStep | null {
  if (typeof x !== 'object' || x === null) return null;
  const { key, v, delta: d } = x as Partial<Record<keyof KeptStep, unknown>>;
  return typeof key === 'string' && v === 1 && typeof d === 'object' && d !== null
    ? { key, v, delta: d as Delta }
    : null;
}

/** The past (older first) stored steps give back from `present` (`steps`: the newest first); what can't be read is
 *  left out, never thrown. */
export function restoreHistory(present: DrawDocument, steps: readonly unknown[]): DrawDocument[] {
  const past: DrawDocument[] = [];
  let newer = present;
  for (const raw of steps) {
    const step = readStep(raw);
    const doc = step ? applyDelta(newer, step.delta) : BAD;
    if (!step || doc === BAD || !isDocument(doc)) break;
    remember(newer, doc, step); // checked by the model: the next save neither encodes nor writes it again
    past.push(doc);
    newer = doc;
  }
  return past.reverse();
}
