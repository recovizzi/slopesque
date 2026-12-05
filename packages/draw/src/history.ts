// Undo and redo (add-draw-app design.md § 3; add-draw-motion design.md § 10): snapshots of the immutable WHOLE
// document (structural sharing: a step costs the root, the path down to the level it touched and the layer it
// touched), `limits.history` steps back at most (50), and bounded by the bytes of the blobs the snapshots retain
// (`limits.historyBytes`): beyond, the oldest steps drop. ONE history for the whole tree; each snapshot knows the
// level where the step that made it was done, so an undo or a redo takes the editor there (« Annuler annule la
// dernière chose, où qu'elle soit »); entering or leaving a composition is not a step. A gesture made of many changes
// (a slider dragged) is one step: push its changes with the same `gesture` key. A host keeps the newest steps with
// its work (kept-history.ts) and gives them back at the next opening (`createHistory`'s `past`); the redos are never
// kept.
import { deepestLevel, PROJECT_LEVEL, type LevelPath } from './levels/lens.js';
import type { EditorLimits } from './profile.js';
import type { DrawDocument } from './types.js';

/** A step of the history: the document after it, and the level where it was done (`[]`: the project). */
export interface Snapshot {
  readonly doc: DrawDocument;
  readonly level: LevelPath;
}

/** A snapshot at the project's level (a document opened, a step kept in v1). */
export const projectSnapshot = (doc: DrawDocument): Snapshot => ({ doc, level: PROJECT_LEVEL });

export interface DrawHistory {
  /** Older first; `present` is the document shown. */
  readonly past: readonly Snapshot[];
  readonly present: Snapshot;
  /** The next redo first. */
  readonly future: readonly Snapshot[];
  /** The gesture the present step belongs to (null: closed). */
  readonly gesture: string | null;
  readonly limits: Pick<EditorLimits, 'history' | 'historyBytes'>;
}

/** A history at `doc` (its present at `level`, the project's by default); `past`: the steps to start with, older
 *  first (kept with the work), bounded like any. */
export const createHistory = (
  doc: DrawDocument,
  limits: Pick<EditorLimits, 'history' | 'historyBytes'>,
  past: readonly Snapshot[] = [],
  level: LevelPath = PROJECT_LEVEL,
): DrawHistory =>
  bound({
    past,
    present: { doc, level },
    future: [],
    gesture: null,
    limits: { history: limits.history, historyBytes: limits.historyBytes },
  });

/** The bytes of the distinct blobs the documents reference. */
export function retainedBytes(docs: readonly DrawDocument[]): number {
  const seen = new Map<string, number>();
  for (const d of docs) for (const [id, a] of Object.entries(d.assets)) seen.set(id, a.bytes);
  let n = 0;
  for (const b of seen.values()) n += b;
  return n;
}

/** The oldest steps dropped while the history retains too many bytes (the present always kept, then the redos). */
function bound(h: DrawHistory): DrawHistory {
  let { past, future } = h;
  past = past.slice(Math.max(0, past.length - h.limits.history));
  const docs = (list: readonly Snapshot[]) => list.map(x => x.doc);
  while (
    (past.length || future.length) &&
    retainedBytes([...docs(past), h.present.doc, ...docs(future)]) > h.limits.historyBytes
  ) {
    if (past.length) past = past.slice(1);
    else future = future.slice(0, -1);
  }
  return past === h.past && future === h.future ? h : { ...h, past, future };
}

/** A new present after a change done at `level` (the same document: nothing). With the `gesture` of the present
 *  step, it replaces the present instead of making a step; any other push, an undo or a redo closes the gesture.
 *  Redos are dropped. */
export function push(h: DrawHistory, doc: DrawDocument, level: LevelPath, gesture: string | null = null): DrawHistory {
  if (doc === h.present.doc) return h;
  const present = { doc, level };
  if (gesture !== null && gesture === h.gesture) return bound({ ...h, present, future: [] });
  return bound({ ...h, past: [...h.past, h.present], present, future: [], gesture });
}

/** The present's document replaced without a step, its level kept (opening a project; a change that is not the
 *  person's, as a growth that follows a move and belongs to it). */
export const replacePresent = (h: DrawHistory, doc: DrawDocument): DrawHistory =>
  doc === h.present.doc ? h : bound({ ...h, present: { ...h.present, doc } });

export const canUndo = (h: DrawHistory) => h.past.length > 0;
export const canRedo = (h: DrawHistory) => h.future.length > 0;

/** An undo or a redo: the history after it, and the level the editor goes to — the undone step's (the deepest of
 *  it that still exists in the document now shown: a composition that no longer exists, the level above), the
 *  redone step's. Nothing to undo or redo: the same history, at the present's level. */
export interface HistoryMove {
  history: DrawHistory;
  level: LevelPath;
}

export function undo(h: DrawHistory): HistoryMove {
  if (!h.past.length) return { history: h, level: h.present.level };
  const present = h.past[h.past.length - 1];
  return {
    history: { ...h, past: h.past.slice(0, -1), present, future: [h.present, ...h.future], gesture: null },
    level: deepestLevel(present.doc, h.present.level),
  };
}

export function redo(h: DrawHistory): HistoryMove {
  if (!h.future.length) return { history: h, level: h.present.level };
  const present = h.future[0];
  return {
    history: { ...h, past: [...h.past, h.present], present, future: h.future.slice(1), gesture: null },
    level: deepestLevel(present.doc, present.level),
  };
}

/** Closes the present gesture: the next push makes a step whatever its key. */
export const endGesture = (h: DrawHistory): DrawHistory => (h.gesture === null ? h : { ...h, gesture: null });
