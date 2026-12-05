// The commit funnel (openspec add-draw-motion, design.md § 6.2, § 9, § 11): every change of the document goes through
// here before it becomes a step. An operation is built on one of the three views (store/levels.ts) — `frame` (the
// default: what the canvas shows and the tools read), `level` (the strip's actions on the timeline), `root` (what
// changes the shared canvas' size: the format, « Animer » resizing) —; its result goes back the way it came: an edit
// of the frame view settles into the level (`settleFrameEdit`: the evolving layers' steps, the whole motion, or the
// refusal `between`), the level is written at its path (`withinLevel`, which refuses past the profile's layers of the
// level and of the whole project), then « Libre » grows over the whole tree (`growCanvas`). Pure: the store pushes
// what it gives, `withinBudget` weighs it beforehand.
import {
  growCanvas,
  settleFrameEdit,
  withinLevel,
  type DrawDocument,
  type EditorProfile,
  type OpResult,
} from '@slopesque/draw';
import { measureText } from '../fonts/measure';
import { frameDoc, frameEditOf, rootDoc, type LevelState } from './levels';
import type { EditorState } from './store';

/** The view an operation was built on (store/levels.ts). */
export type Base = 'frame' | 'level' | 'root';

export interface FunnelOptions {
  /** The view the result was built on (default: the frame view). */
  on?: Base;
  /** A rotation gesture's cumulative signed turn (degrees, turns included; engine `transformed`). */
  turned?: number | null;
}

type FunnelState = LevelState & Pick<EditorState, 'scope' | 'profile'>;

/** The whole document an operation's result makes, or its refusal (an unchanged result: the present itself). */
export function funnel(s: FunnelState, next: DrawDocument | OpResult, o: FunnelOptions = {}): OpResult {
  if ('ok' in next && !next.ok) return next;
  const result = 'ok' in next ? next.doc : next;
  const root = rootDoc(s);
  const made = o.on === 'root' ? { ok: true as const, doc: result } : intoLevel(s, root, result, o);
  if (!made.ok || made.doc === root) return made;
  return { ok: true, doc: grown(made.doc, s.profile) };
}

/** The result written at the open level: a frame view's edit settled first. */
function intoLevel(s: FunnelState, root: DrawDocument, result: DrawDocument, o: FunnelOptions): OpResult {
  const frame = o.on === 'level' ? null : frameDoc(s);
  const edit = frameEditOf(s, o.turned ?? null);
  return withinLevel(
    root,
    s.level,
    view => (!frame || frame === view ? result : settleFrameEdit(view, frame, result, edit, { measure: measureText })),
    s.profile,
  );
}

/** « Libre » grows when its content goes past an edge (spec « Format Libre »), within the same step. */
const grown = (doc: DrawDocument, profile: EditorProfile) => growCanvas(doc, profile, measureText);
