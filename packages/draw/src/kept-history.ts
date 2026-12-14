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
//
// v2 (add-draw-motion design.md § 2, § 10): a step keeps its level (where it was done). The deltas walk the layer
// tree like any JSON: the lists of objects with an id inside a composition (its layers, its timeline's frames) are
// matched by id as the document's are. A step of v1 is read at the project's level, its document migrated
// (`upgradeDocument`: the layers it brings back have no `motion`) before it is checked. A step kept while the
// documents were v2 (add-book-app design.md § 3) brings back layers without their `pin`: they get it
// (`upgradeLayers`), and the step is encoded again (a new key) for the next save.
//
// A document repaired as it is read (anim/repair.ts: an evolving layer saved without reflecting its first step) is
// read back as stored: each delta applies to the stored document it was made from, and the step's document is then
// repaired as the present is; a step next to a repaired document is encoded again (a new key) for the next save, its
// delta from the repaired one.
import { applyDelta, BAD, delta, type Delta } from './delta.js';
import { repairDocument } from './anim/repair.js';
import { parseDocument } from './document.js';
import type { Snapshot } from './history.js';
import { newId } from './ids.js';
import { PROJECT_LEVEL, sameLevel, type LevelPath } from './levels/lens.js';
import { referencedBlobs } from './levels/tree.js';
import type { BlobId, DrawDocument } from './types.js';
import { upgradeDocument, upgradeLayers } from './upgrade.js';

/** A step as a host stores it (one record each): its key, the format, the level where it was done, the delta from
 *  the newer document to its own. Steps of v1 (`{ key, v: 1, delta }`, no level) are still read, and encoded again
 *  in v2 (a new key) for the next save. */
export interface KeptStep {
  key: string;
  v: 2;
  level: LevelPath;
  delta: Delta;
}

export interface KeptEncoding {
  /** The newest first. */
  steps: KeptStep[];
  /** The blobs the kept steps reference that the present doesn't (kept with the work, never copied; an asset a step
   *  merely lists, unreferenced there too, is not one). */
  blobs: ReadonlySet<BlobId>;
  /** The steps' JSON and those blobs, in bytes. */
  bytes: number;
}

const encoder = new TextEncoder();
const NOTHING: Delta = { k: 'o', set: {}, drop: [] };
/** A step's document read back, checked by the model (its own objects kept: shared with the newer one). */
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
function encoded(newer: DrawDocument, older: Snapshot): Encoded {
  const m = memo.get(older.doc);
  if (m?.newer === newer && sameLevel(m.step.level, older.level)) return m;
  return remember(newer, older.doc, {
    key: newId(),
    v: 2,
    level: older.level,
    delta: delta(newer, older.doc) ?? NOTHING,
  });
}

export interface KeepOptions {
  /** The bytes the kept steps may take (the project's budget less the present's weight). */
  budget: number;
  /** The blob is at hand (given or already stored); a step needing a missing one ends the history there. */
  has(id: BlobId): boolean;
}

/** The steps of `past` (older first, as the history has them) kept with `present`: the newest that fit the budget. */
export function keepHistory(present: DrawDocument, past: readonly Snapshot[], o: KeepOptions): KeptEncoding {
  const steps: KeptStep[] = [];
  const blobs = new Set<BlobId>();
  let bytes = 0;
  let newer = present;
  const current = new Set(referencedBlobs(present));
  for (let i = past.length - 1; i >= 0; i--) {
    const older = past[i];
    const e = encoded(newer, older);
    const extra = referencedBlobs(older.doc).filter(id => !current.has(id) && !blobs.has(id));
    if (extra.some(id => !o.has(id))) break;
    const cost = e.bytes + extra.reduce((n, id) => n + older.doc.assets[id].bytes, 0);
    if (bytes + cost > o.budget) break;
    bytes += cost;
    for (const id of extra) blobs.add(id);
    steps.push(e.step);
    newer = older.doc;
  }
  return { steps, blobs, bytes };
}

const isLevel = (x: unknown): x is LevelPath => Array.isArray(x) && x.every(id => typeof id === 'string');

/** A stored step read back (null: not one of ours); a v1 step is at the project's level. */
function readStep(x: unknown): (Omit<KeptStep, 'v'> & { v: 1 | 2 }) | null {
  if (typeof x !== 'object' || x === null) return null;
  const { key, v, level, delta: d } = x as Partial<Record<keyof KeptStep, unknown>>;
  if (typeof key !== 'string' || typeof d !== 'object' || d === null) return null;
  if (v === 1) return { key, v, level: PROJECT_LEVEL, delta: d as Delta };
  return v === 2 && isLevel(level) ? { key, v, level, delta: d as Delta } : null;
}

/** The past (older first) stored steps give back from `present` (`steps`: the newest first), each at its level;
 *  what can't be read is left out, never thrown. `read`: the present as stored, when it was repaired as it was read
 *  (parseDocument's `read`): the steps' differences are from it. */
export function restoreHistory(
  present: DrawDocument,
  steps: readonly unknown[],
  read: DrawDocument = present,
): Snapshot[] {
  const past: Snapshot[] = [];
  let newer = present;
  let newerRead = read;
  for (const raw of steps) {
    const step = readStep(raw);
    const applied = step ? applyDelta(newerRead, step.delta) : BAD;
    // a v1 step's document is a v1 document (`v` itself never differs between two steps: it is the present's); a step
    // kept in v2 may bring back layers without their `pin`
    const stored = step && applied !== BAD ? (step.v === 1 ? v1(applied) : upgradeLayers(applied)) : BAD;
    if (!step || !isDocument(stored)) break;
    const doc = repairDocument(stored);
    // checked by the model: the next save neither encodes nor writes it again; a v1 step (its delta brings back
    // layers without `motion`), one that brought back layers without `pin`, or one next to a repaired document, is
    // encoded again: the next save writes it once
    const { key, level } = step;
    const asStored = step.v === 2 && doc === stored && stored === applied && newer === newerRead;
    remember(
      newer,
      doc,
      asStored
        ? { key, v: 2, level, delta: step.delta }
        : { key: newId(), v: 2, level, delta: delta(newer, doc) ?? NOTHING },
    );
    past.push({ doc, level: step.level });
    newer = doc;
    newerRead = stored;
  }
  return past.reverse();
}

/** A document marked v1, for `upgradeDocument` to migrate the layers it holds without `motion`. */
const v1 = (x: unknown) => (typeof x === 'object' && x !== null ? upgradeDocument({ ...x, v: 1 }) : x);
