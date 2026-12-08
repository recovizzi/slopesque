// The editor's state, one store per mounted editor (zustand's createStore, given by a React context: two editors can
// live side by side). The WHOLE document is the history's present (the model's undo history: shared snapshots, each
// with the level of its step, the profile's steps and bytes); the editor works in one level of it (`level`: the
// project, or a composition) and reads it through three views (store/levels.ts: `rootDoc`, `levelDoc`, `frameDoc`;
// their hooks in context.ts). Every change of the document goes through `apply` — the commit funnel (store/funnel.ts):
// an operation's result settled from the frame view into the level, written at its path, a refusal shown —, `undo` or
// `redo` (which take the editor to their step's level), or `leaveLevel` (the parent fitted to its composition). The
// rest is the editor's own: the tool and its options, the chosen layers, the view's zoom shown, the open level's
// frame, strip and scope (the other levels' in `levels`), the notice, the help. The engine is here too, for the views
// that drive it (zoom buttons).
import { createStore } from 'zustand';
import {
  createHistory,
  endGesture,
  pruneAssets,
  push,
  redo,
  replacePresent,
  undo,
  PROJECT_LEVEL,
  type DrawDocument,
  type EditorProfile,
  type Snapshot,
  type ToolId,
} from '@slopesque/draw';
import type { FrameThumbs } from '../anim/thumbs';
import type { DrawBlobs, DrawRenderer } from '../engine/types';
import { followTimeline, startSelection } from '../anim/follow';
import { funnel } from './funnel';
import { enterLevel, goToStep, leaveLevel } from './level-moves';
import { levelDoc, presentIn } from './levels';
import type { EditorStore, EditorStoreState } from './state';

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

    apply(next, o = {}) {
      const s = get();
      const made = funnel(s, next, o);
      if (!made.ok) {
        set({ notice: { kind: 'limit', refusal: made.refusal, adding: o.adding ?? null } });
        return false;
      }
      const history = push(s.history, made.doc, s.level, o.gesture ?? null);
      if (history === s.history && !o.select) return true;
      const selection = presentIn(levelDoc({ history, level: s.level }), o.select ?? s.selection);
      set({ history, selection, reapply: null });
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
      set({ history: endGesture(get().history) });
    },
    setTool(tool) {
      if (tool !== get().tool) set({ tool });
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
    addBlobs(blobs) {
      if (!blobs.size) return;
      set({ blobs: new Map([...get().blobs, ...blobs]) });
    },
    settle(doc) {
      const s = get();
      const history = replacePresent(s.history, pruneAssets(doc));
      if (history !== s.history)
        set({ history, selection: presentIn(levelDoc({ history, level: s.level }), s.selection) });
    },
    set,
  }));
  followTimeline(store);
  if (init.thumbs) store.setState({ thumbs: init.thumbs(store) });
  return store;
}
