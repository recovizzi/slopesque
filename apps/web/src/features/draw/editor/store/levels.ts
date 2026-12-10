// The editor's levels (openspec add-draw-motion, design.md § 3, § 6.2, § 10, § 11), pure: the store keeps the WHOLE
// document in its history and the open level's path (`level`: `[]` the project, else the ids of the compositions
// down to it). What the editor reads is one of three views of it — the whole document (`rootDoc`: the host, the
// exports, the breadcrumb), the open level seen as a document (`levelDoc`: the strip, its timeline), and that level
// on its current frame, each evolving layer materialised there (`frameDoc`: what the canvas shows, what the tools and
// the layers panel read and build their operations on). Each level remembers its current frame, its strip's
// selection, its scope and its chosen layers (`LevelMemory`), given back when the editor comes back to it.
import {
  compAt,
  compFrameAt,
  deepestLevel,
  frameIndex,
  frameView,
  levelView,
  PROJECT_LEVEL,
  type DrawDocument,
  type FrameEdit,
  type Id,
  type LevelPath,
} from '@slopesque/draw';
import type { Scope } from '../anim/scope';
import { currentMeasure } from '../fonts/measure';
import type { EditorState, FrameKeys } from './state';

/** What a level keeps while the editor is elsewhere (the top of the store holds the open level's). */
export interface LevelMemory {
  frame: Id | null;
  frameKeys: FrameKeys | null;
  scope: Scope;
  selection: readonly Id[];
}

/** The key of a level in the memory (`''`: the project). */
export const levelKey = (path: LevelPath): string => path.join('/');

/** The store's part the views are read from. */
export type LevelState = Pick<EditorState, 'history' | 'level' | 'frame'>;

/** The whole document (the history's present). */
export const rootDoc = (s: Pick<EditorState, 'history'>): DrawDocument => s.history.present.doc;

/** The open level seen as a document (memoised by the model: the same document gives the same view); a level gone
 *  from the document (never for long: the store moves up) reads as its deepest part still there. */
export function levelDoc(s: Pick<EditorState, 'history' | 'level'>): DrawDocument {
  const doc = rootDoc(s);
  return levelView(doc, s.level) ?? levelView(doc, deepestLevel(doc, s.level)) ?? doc;
}

/** The index of the open level's current frame (null: a still level). */
export function frameIndexOf(s: LevelState): number | null {
  const view = levelDoc(s);
  if (!view.timeline) return null;
  const i = s.frame ? frameIndex(view, s.frame) : 0;
  return Math.max(0, i);
}

/** The open level on its current frame: each evolving layer at its state there (the level itself when nothing
 *  evolves; memoised: the same level and frame, the same view). */
export const frameDoc = (s: LevelState): DrawDocument =>
  frameView(levelDoc(s), frameIndexOf(s), { measure: currentMeasure() });

/** Where an edit of the canvas is made: the open level's frame, the strip's scope (« Toutes » while « Déplacer toute
 *  l'évolution » is on: motion/whole.ts), a rotation gesture's turn. */
export const frameEditOf = (
  s: LevelState & Pick<EditorState, 'scope' | 'wholeMotion'>,
  turned: number | null = null,
): FrameEdit => ({
  index: frameIndexOf(s),
  scope: s.wholeMotion ? 'all' : s.scope,
  turned,
});

/** The project's current frame, wherever the editor is (the host's `info`, an export from the current frame). */
export function rootFrame(s: Pick<EditorState, 'level' | 'frame' | 'levels'>): Id | null {
  return s.level.length ? (s.levels.get(levelKey(PROJECT_LEVEL))?.frame ?? null) : s.frame;
}

/** The frame a level shows when the editor comes into it: the one its composition shows at its parent's current
 *  frame (the parent's own: `frameOf`, else found the same way from above); the project: `frameOf` or its first. */
function entryFrame(doc: DrawDocument, path: LevelPath, frameOf: (p: LevelPath) => Id | null): Id | null {
  const view = levelView(doc, path);
  if (!view?.timeline) return null;
  const own = (p: LevelPath, v: DrawDocument) => {
    const f = frameOf(p);
    return f && frameIndex(v, f) >= 0 ? f : null;
  };
  if (!path.length) return own(path, view) ?? view.timeline.frames[0]?.id ?? null;
  const parentPath = path.slice(0, -1);
  const parent = levelView(doc, parentPath);
  const comp = compAt(doc, path);
  if (!parent || !comp) return view.timeline.frames[0]?.id ?? null;
  const at = own(parentPath, parent) ?? entryFrame(doc, parentPath, frameOf);
  const index = parent.timeline && at ? frameIndex(parent, at) : null;
  return comp.timeline.frames[compFrameAt(parent, comp, index)]?.id ?? null;
}

/** The chosen ids that are layers of the level (the same array when all are). */
export function presentIn(view: DrawDocument, ids: readonly Id[]): readonly Id[] {
  const kept = ids.filter(id => view.layers.some(l => l.id === id));
  return kept.length === ids.length ? ids : kept;
}

/** The open level's state, as its memory keeps it. */
const memoryOf = (s: Pick<EditorState, 'frame' | 'frameKeys' | 'scope' | 'selection'>): LevelMemory => ({
  frame: s.frame,
  frameKeys: s.frameKeys,
  scope: s.scope,
  selection: s.selection,
});

/** How the editor comes to a level: `enter`, from its parent (the frame its composition shows there, no layer
 *  chosen: spec « Composition : entrer et appliquer »); `back`, anywhere else (leaving a child, an undo, a redo: what
 *  the level remembered, checked against the document). */
export type Arrival = 'enter' | 'back';

/** The store's patch that opens the level `to` (left as it is when it no longer exists: its deepest part), the
 *  open level's state remembered. */
export function openPatch(
  s: Pick<EditorState, 'history' | 'level' | 'levels' | 'frame' | 'frameKeys' | 'scope' | 'selection'>,
  to: LevelPath,
  how: Arrival,
) {
  const doc = rootDoc(s);
  const path = deepestLevel(doc, to);
  const levels = new Map(s.levels);
  levels.set(levelKey(s.level), memoryOf(s));
  const kept = levels.get(levelKey(path));
  levels.delete(levelKey(path));
  const view = levelView(doc, path) ?? doc;
  const frameOf = (p: LevelPath) => levels.get(levelKey(p))?.frame ?? null;
  const remembered = how === 'back' && kept?.frame && frameIndex(view, kept.frame) >= 0 ? kept.frame : null;
  const frame = remembered ?? entryFrame(doc, path, frameOf);
  const keys = how === 'back' && remembered && kept?.frameKeys;
  const keysValid = keys && frameIndex(view, keys.a) >= 0 && frameIndex(view, keys.b) >= 0;
  return {
    level: path,
    levels,
    frame,
    frameKeys: keysValid ? keys : frame ? { a: frame, b: frame } : null,
    scope: kept?.scope ?? 'selection',
    selection: how === 'back' && kept ? presentIn(view, kept.selection) : [],
    playing: false,
    reapply: null,
    flash: null,
    node: null,
    stroke: null,
    layerMenu: null,
    renaming: null,
  } satisfies Partial<EditorState>;
}
