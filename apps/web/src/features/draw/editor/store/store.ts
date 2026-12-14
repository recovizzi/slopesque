// The editor's state, one store per mounted editor (zustand's createStore, given by a React context: two editors can
// live side by side). The WHOLE document is the history's present (the model's undo history: shared snapshots, each
// with the level of its step, the profile's steps and bytes); the editor works in one level of it (`level`: the
// project, or a composition) and reads it through three views (store/levels.ts: `rootDoc`, `levelDoc`, `frameDoc`;
// their hooks in context.ts). Every change of the document goes through `apply` — the commit funnel (store/funnel.ts):
// an operation's result settled from the frame view into the level, written at its path, a refusal shown; with the
// blobs it brings (in the same `set`), and weighed against the profile's `limits.projectBytes` when asked —, `settle`,
// `undo` or `redo` (which take the editor to their step's level), or `leaveLevel` (the parent fitted to its
// composition); what follows a change (the strip's frame, the chosen stroke: store/follow.ts) is part of its `set`.
// The rest is the editor's own: the tool and its options, the chosen layers, the view's zoom shown, the open level's
// frame, strip and scope (the other levels' in `levels`), the notice, the help. The engine is here too, for the views
// that drive it (zoom buttons).
import { createStore } from 'zustand';
import {
  createHistory,
  endGesture,
  projectBytes,
  pruneAssets,
  push,
  redo,
  replacePresent,
  undo,
  PROJECT_LEVEL,
  type DrawDocument,
  type EditorProfile,
  type OpResult,
  type Snapshot,
  type ToolId,
} from '@slopesque/draw';
import type { FrameThumbs } from '../anim/thumbs';
import type { DrawBlobs, DrawRenderer } from '../engine/render-types';
import { NO_HOST, type EditorHost } from '../host';
import { followWholeMotion, wholeAfter } from '../motion/whole';
import { followed, startSelection } from './follow';
import { funnel } from './funnel';
import { enterLevel, goToStep, leaveLevel } from './level-moves';
import { levelDoc, presentIn } from './levels';
import type { ApplyOptions, EditorStore, EditorStoreState } from './state';

export interface EditorInit {
  profile: EditorProfile;
  document: DrawDocument;
  /** The undo steps to start with (kept with the work by the host), older first, each at its level. */
  past?: readonly Snapshot[];
  blobs: DrawBlobs;
  tool: ToolId;
  renderer: DrawRenderer | null;
  thumbs?: (store: EditorStore) => FrameThumbs;
  /** The layers panel folded at the start (the host's). */
  layersFolded?: boolean;
  /** What the host adds (none: the Dessin's editor). */
  host?: EditorHost;
}

export function createEditorStore(init: EditorInit): EditorStore {
  const first = init.document.timeline?.frames[0]?.id ?? null;
  const store: EditorStore = createStore<EditorStoreState>()((set, get) => ({
    profile: init.profile,
    history: createHistory(init.document, init.profile.limits, init.past),
    level: PROJECT_LEVEL,
    levels: new Map(),
    blobs: init.blobs,
    tool: init.tool,
    options: {},
    selection: startSelection(init.document),
    node: null,
    zoom: 1,
    frame: first,
    frameKeys: first ? { a: first, b: first } : null,
    scope: 'selection',
    lastEase: 'smooth',
    wholeMotion: false,
    rest: 'dim',
    reapply: null,
    flash: null,
    playing: false,
    onion: false,
    notice: null,
    help: false,
    engine: null,
    renderer: init.renderer,
    layersOpen: false,
    layersFolded: init.layersFolded ?? false,
    layerMenu: null,
    renaming: null,
    stroke: null,
    thumbs: null,
    ask: null,
    copied: null,
    host: init.host ?? NO_HOST,
    writingRich: null,

    apply(next, o = {}) {
      const s = get();
      const made = weighed(s, funnel(s, next, o), o);
      const whole = wholeAfter(s, o);
      if (!made.ok) {
        set({ notice: { kind: 'limit', refusal: made.refusal, adding: o.adding ?? null }, ...whole });
        return false;
      }
      const history = push(s.history, made.doc, s.level, o.gesture ?? null);
      if (history === s.history && !o.select) {
        if (whole.wholeMotion === false) set(whole);
        return true;
      }
      const selection = presentIn(levelDoc({ history, level: s.level }), o.select ?? s.selection);
      set(followed(s, { history, selection, reapply: null, ...withBlobs(s.blobs, o.blobs), ...whole }));
      return true;
    },
    undo() {
      goToStep(store, undo(get().history));
    },
    redo() {
      goToStep(store, redo(get().history));
    },
    enterLevel: path => enterLevel(store, path),
    leaveLevel: () => leaveLevel(store),
    endGesture() {
      set({ history: endGesture(get().history), wholeMotion: false });
    },
    setTool(tool) {
      if (tool !== get().tool) set({ tool, stroke: null }); // a stroke is chosen by the brush's « Traits » only
    },
    setOptions(tool, patch) {
      const options = get().options;
      set({ options: { ...options, [tool]: { ...options[tool], ...patch } } });
    },
    select(ids) {
      const s = get();
      const next = presentIn(levelDoc(s), ids);
      if (next.length !== s.selection.length || next.some((id, i) => id !== s.selection[i])) set({ selection: next });
    },
    settle(doc, blobs) {
      const s = get();
      const history = replacePresent(s.history, pruneAssets(doc));
      if (history === s.history) return;
      const selection = presentIn(levelDoc({ history, level: s.level }), s.selection);
      set(followed(s, { history, selection, ...withBlobs(s.blobs, blobs) }));
    },
    set,
  }));
  if (init.thumbs) store.setState({ thumbs: init.thumbs(store) });
  followWholeMotion(store);
  return store;
}

/** The store's blobs with `added` (none: no change of them). */
const withBlobs = (blobs: DrawBlobs, added: DrawBlobs | undefined): { blobs?: DrawBlobs } =>
  added?.size ? { blobs: new Map([...blobs, ...added]) } : {};

/** The funnel's result refused, when `o.budget` asks, past the profile's weight limit (spec « Projets sur l'appareil »:
 *  « Ce projet dépasse 40 Mo. »): the whole document with its new blobs weighed by the model's `projectBytes`, the
 *  measure of a save. */
function weighed(s: EditorStoreState, made: OpResult, o: ApplyOptions): OpResult {
  if (!made.ok || !o.budget) return made;
  const limit = s.profile.limits.projectBytes;
  const bytes = projectBytes(made.doc, o.blobs ?? new Map(), s.blobs);
  return bytes > limit ? { ok: false, refusal: { kind: 'bytes', limit, count: bytes } } : made;
}
