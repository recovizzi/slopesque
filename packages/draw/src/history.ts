// Undo and redo (design.md § 3): snapshots of the immutable document (structural sharing: a step costs the root and
// the layer it touched), `limits.history` steps back at most (50), and bounded by the bytes of the blobs the
// snapshots retain (`limits.historyBytes`): beyond, the oldest steps drop. A gesture made of many changes (a slider
// dragged) is one step: push its changes with the same `gesture` key. A host keeps the newest steps with its work
// (kept-history.ts) and gives them back at the next opening (`createHistory`'s `past`); the redos are never kept.
import type { EditorLimits } from './profile.js';
import type { DrawDocument } from './types.js';

export interface DrawHistory {
  /** Older first; `present` is the document shown. */
  readonly past: readonly DrawDocument[];
  readonly present: DrawDocument;
  /** The next redo first. */
  readonly future: readonly DrawDocument[];
  /** The gesture the present step belongs to (null: closed). */
  readonly gesture: string | null;
  readonly limits: Pick<EditorLimits, 'history' | 'historyBytes'>;
}

/** A history at `doc`; `past`: the steps to start with, older first (kept with the work), bounded like any. */
export const createHistory = (
  doc: DrawDocument,
  limits: Pick<EditorLimits, 'history' | 'historyBytes'>,
  past: readonly DrawDocument[] = [],
): DrawHistory =>
  bound({
    past,
    present: doc,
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
  while ((past.length || future.length) && retainedBytes([...past, h.present, ...future]) > h.limits.historyBytes) {
    if (past.length) past = past.slice(1);
    else future = future.slice(0, -1);
  }
  return past === h.past && future === h.future ? h : { ...h, past, future };
}

/** A new present after a change (the same document: nothing). With the `gesture` of the present step, it replaces
 *  the present instead of making a step; any other push, an undo or a redo closes the gesture. Redos are dropped. */
export function push(h: DrawHistory, doc: DrawDocument, gesture: string | null = null): DrawHistory {
  if (doc === h.present) return h;
  if (gesture !== null && gesture === h.gesture) return bound({ ...h, present: doc, future: [] });
  return bound({ ...h, past: [...h.past, h.present], present: doc, future: [], gesture });
}

/** The present replaced without a step (opening a project; a change that is not the person's, as a growth that
 *  follows a move and belongs to it). */
export const replacePresent = (h: DrawHistory, doc: DrawDocument): DrawHistory =>
  doc === h.present ? h : bound({ ...h, present: doc });

export const canUndo = (h: DrawHistory) => h.past.length > 0;
export const canRedo = (h: DrawHistory) => h.future.length > 0;

export function undo(h: DrawHistory): DrawHistory {
  if (!h.past.length) return h;
  return {
    ...h,
    past: h.past.slice(0, -1),
    present: h.past[h.past.length - 1],
    future: [h.present, ...h.future],
    gesture: null,
  };
}

export function redo(h: DrawHistory): DrawHistory {
  if (!h.future.length) return h;
  return { ...h, past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1), gesture: null };
}

/** Closes the present gesture: the next push makes a step whatever its key. */
export const endGesture = (h: DrawHistory): DrawHistory => (h.gesture === null ? h : { ...h, gesture: null });
