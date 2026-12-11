// The commit funnel (openspec add-draw-motion, design.md § 6.2, § 9, § 11): every change of the document goes through
// here before it becomes a step. An operation is built on one of the three views (store/levels.ts) — `frame` (the
// default: what the canvas shows and the tools read), `level` (the strip's actions on the timeline), `root` (what
// changes the shared canvas' size: the format, « Animer » resizing) —; its result goes back the way it came: an edit
// of the frame view settles into the level (`settleFrameEdit`: the evolving layers' steps, a step put between two,
// the whole motion, or the refusal `steps`), the layers it adds placed on the strip's scope when the operation asks it (`onScope`: a layer
// drawn, pasted or imported is visible on the current frame, the selection or every frame — spec « Frise : portée des
// actions »), the level is written at its path (`withinLevel`, which refuses past the profile's layers of the level
// and of the whole project), then « Libre » grows over the whole tree (`growCanvas`) and the assets nothing references
// any more leave the document (`pruneAssets`: their blobs are no longer saved; an undo step still holding one keeps
// it). Pure: the store weighs what it gives when asked (`budget`) and pushes it.
import {
  clearSpan,
  growCanvas,
  pruneAssets,
  setSpan,
  settleFrameEdit,
  spanOverSteps,
  updateLayer,
  withinLevel,
  type DrawDocument,
  type EditorProfile,
  type Id,
  type OpResult,
} from '@slopesque/draw';
import { scopeFrames } from '../anim/scope';
import { currentMeasure } from '../fonts/measure';
import { frameEditOf, rootDoc, type LevelState } from './levels';
import type { EditorState } from './state';

/** The view an operation was built on (store/levels.ts). */
export type Base = 'frame' | 'level' | 'root';

export interface FunnelOptions {
  /** The view the result was built on (default: the frame view). */
  on?: Base;
  /** A rotation gesture's cumulative signed turn (degrees, turns included; engine `transformed`). */
  turned?: number | null;
  /** The layers the result adds (new ids in the level) are visible on the scope's frames: a layer drawn, pasted or
   *  imported. Not a duplicate (it keeps its original's), nor what carries its own time (an imported animation,
   *  « Animer », a composition made, a mix). */
  onScope?: boolean;
}

type FunnelState = LevelState & Pick<EditorState, 'scope' | 'wholeMotion' | 'profile' | 'frameKeys'>;

/** The whole document an operation's result makes, or its refusal (an unchanged result: the present itself). */
export function funnel(s: FunnelState, next: DrawDocument | OpResult, o: FunnelOptions = {}): OpResult {
  if ('ok' in next && !next.ok) return next;
  const result = 'ok' in next ? next.doc : next;
  const root = rootDoc(s);
  const made = o.on === 'root' ? { ok: true as const, doc: result } : intoLevel(s, root, result, o);
  if (!made.ok || made.doc === root) return made;
  return { ok: true, doc: pruneAssets(grown(made.doc, s.profile)) };
}

/** The result written at the open level: a frame view's edit settled first (on every frame, a « Début » too). */
function intoLevel(s: FunnelState, root: DrawDocument, result: DrawDocument, o: FunnelOptions): OpResult {
  const edit = frameEditOf(s, o.turned ?? null);
  return withinLevel(
    root,
    s.level,
    view => {
      const settled = o.on === 'level' ? result : settleFrameEdit(view, result, edit, { measure: currentMeasure() });
      if (!o.onScope || ('ok' in settled && !settled.ok)) return settled;
      const doc = 'ok' in settled ? settled.doc : settled;
      return { ok: true, doc: onScope(view, doc, s) };
    },
    s.profile,
  );
}

/** The layers `doc` adds to the level `view` visible on the scope's frames (every frame: no span); a still level, or
 *  no frame: as they are. */
function onScope(view: DrawDocument, doc: DrawDocument, s: FunnelState): DrawDocument {
  if (!doc.timeline) return doc;
  const known = new Set(view.layers.map(l => l.id));
  const added: Id[] = doc.layers.flatMap(l => (known.has(l.id) ? [] : [l.id]));
  const frames = s.scope === 'all' ? null : scopeFrames(doc, s.scope, s.frame, s.frameKeys);
  if (!added.length || frames?.length === 0) return doc;
  return added.reduce((d, id) => (frames ? withSteps(setSpan(d, id, frames), id) : clearSpan(d, id)), doc);
}

/** The layer's span stretched over its evolution's steps: an evolving layer stays visible all along it, whatever the scope. */
const withSteps = (doc: DrawDocument, id: Id): DrawDocument => updateLayer(doc, id, l => spanOverSteps(doc, l));

/** « Libre » grows when its content goes past an edge (spec « Format Libre »), within the same step. */
const grown = (doc: DrawDocument, profile: EditorProfile) => growCanvas(doc, profile, currentMeasure());
