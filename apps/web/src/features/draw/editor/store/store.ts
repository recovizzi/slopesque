// The editor's state, one store per mounted editor (zustand's createStore, given by a React context: two editors can
// live side by side). The document is the history's present (the model's undo history: shared snapshots, the
// profile's steps and bytes); every change of it goes through `apply` — an operation's result, a refusal shown —,
// `undo` or `redo`. The rest is the editor's own: the tool and its options, the chosen layers, the view's zoom shown,
// the frame, the notice, the help. The engine is here too, for the views that drive it (zoom buttons).
import { createStore, type StoreApi } from 'zustand';
import {
  createHistory,
  endGesture,
  growCanvas,
  push,
  redo,
  replacePresent,
  undo,
  type DrawDocument,
  type DrawHistory,
  PROJECT_LEVEL,
  type Snapshot,
  type EditorProfile,
  type Id,
  type LayerKind,
  type OpResult,
  type Refusal,
  type ToolId,
} from '@slopesque/draw';
import type { Reapply, Flash } from '../anim/reapply';
import type { ReductionAsk } from '../anim/reduction';
import type { Scope } from '../anim/scope';
import type { FrameThumbs } from '../anim/thumbs';
import type { ChosenNode, DrawEngine, DrawRenderer } from '../engine/types';
import { followTimeline, startSelection } from '../anim/follow';
import { measureText } from '../fonts/measure';
import type { DrawBlobs } from '../types';

/** The strip's selection: the frames from key `a` to key `b`, both included (« 8 → 20 »). */
export interface FrameKeys {
  a: Id;
  b: Id;
}

/** A short message near the tools: the layer limit reached (« 10 calques au plus (10/10) »). */
export interface EditorNotice {
  kind: 'limit';
  refusal: Refusal;
  /** The kind of layer that could not be added (« Mixer… » chooses the layers of that kind). */
  adding: LayerKind | null;
}

export interface ApplyOptions {
  /** A gesture of many changes (a slider dragged, a colour picked) makes one step: give each change its key. */
  gesture?: string;
  /** The layers chosen after it (default: the chosen ones that are still there). */
  select?: readonly Id[];
  /** The kind of layer the operation adds (said by the limit's message). */
  adding?: LayerKind;
}

/** An ink stroke chosen inside its layer (the brush's « Traits »: moved, recoloured, deleted on its own). */
export interface ChosenStroke {
  layer: Id;
  stroke: Id;
}

export interface EditorState {
  readonly profile: EditorProfile;
  history: DrawHistory;
  /** Every blob the history may need (an undo brings a picture back); `onChange` gets those of the present. */
  blobs: DrawBlobs;
  tool: ToolId;
  /** Each tool's options, once changed (else its defaults: tools/options.ts). */
  options: Partial<Record<ToolId, object>>;
  selection: readonly Id[];
  /** The node chosen with Points (it counts while its layer is chosen and the tool is Points). */
  node: ChosenNode | null;
  /** The view's zoom, as the zoom's round shows it. */
  zoom: number;
  /** An animation's current frame (null: a still document). */
  frame: Id | null;
  /** The strip's selection, from key `a` to key `b` (one frame: a = b; null: a still document); it stays put while
   *  the animation plays (anim/selection.ts). */
  frameKeys: FrameKeys | null;
  /** The strip's scope: the frames the next action goes to (anim/scope.ts). One field, the open level's: it is
   *  `selection` at each opening of a project, and the levels' memory (add-draw-motion M13) will keep one per level. */
  scope: Scope;
  /** « Aussi sur »: the last action of the scope, offered again on the frames it missed (anim/reapply.ts). */
  reapply: Reapply | null;
  /** The frames the last « Aussi sur » touched, circled for a moment. */
  flash: Flash | null;
  /** The animation is playing (the strip's play, Entrée). */
  playing: boolean;
  /** The onion skin: the frame before under the current one. */
  onion: boolean;
  notice: EditorNotice | null;
  /** The help window: closed, open, or open at the shortcuts (« ⋯ » → « Aide et raccourcis »). */
  help: boolean | 'keys';
  engine: DrawEngine | null;
  /** The off-screen renderer (a mix's picture, the layers' thumbnails); null: none (a test). */
  readonly renderer: DrawRenderer | null;
  /** The layers panel: open (narrow or low: its drawer), the layer whose « ⋯ » is open, the one being renamed. */
  layersOpen: boolean;
  layerMenu: Id | null;
  renaming: Id | null;
  /** The ink stroke chosen inside its layer (null: none; one that left the document counts for none). */
  stroke: ChosenStroke | null;
  /** The frame strip's thumbnails (null: none, a test) — add-draw-app 4.6. */
  readonly thumbs: FrameThumbs | null;
  /** An imported animation past the limits: the reduction window open on it (anim/reduction.ts; set by
   *  `store.setState`). */
  reduction: ReductionAsk | null;
}

export interface EditorActions {
  /** A new document from an operation (an `OpResult` refused: its notice, nothing changes); true when applied. */
  apply(next: DrawDocument | OpResult, o?: ApplyOptions): boolean;
  undo(): void;
  redo(): void;
  /** Closes the gesture under way: the next change is a new step. */
  endGesture(): void;
  setTool(tool: ToolId): void;
  setOptions(tool: ToolId, patch: object): void;
  select(ids: readonly Id[]): void;
  addBlobs(blobs: DrawBlobs): void;
  /** The present replaced without a step of its own — what follows a step and belongs to it (a cell flattened, an
   *  animation of one frame made still: anim/upkeep.ts); its undo is the step's. */
  settle(doc: DrawDocument): void;
  set(
    patch: Partial<
      Pick<
        EditorState,
        | 'zoom'
        | 'frame'
        | 'frameKeys'
        | 'scope'
        | 'flash'
        | 'playing'
        | 'onion'
        | 'notice'
        | 'help'
        | 'engine'
        | 'node'
        | 'stroke'
        | 'layersOpen'
        | 'layerMenu'
        | 'renaming'
      >
    >,
  ): void;
}

export type EditorStoreState = EditorState & EditorActions;
export type EditorStore = StoreApi<EditorStoreState>;

/** The chosen ids that are layers of the document (the same array when all are). */
function present(doc: DrawDocument, ids: readonly Id[]): readonly Id[] {
  const kept = ids.filter(id => doc.layers.some(l => l.id === id));
  return kept.length === ids.length ? ids : kept;
}

export interface EditorInit {
  profile: EditorProfile;
  document: DrawDocument;
  /** The undo steps to start with (kept with the work by the host), older first, each at its level. */
  past?: readonly Snapshot[];
  blobs: DrawBlobs;
  tool: ToolId;
  renderer: DrawRenderer | null;
  thumbs?: (store: EditorStore) => FrameThumbs;
}

export function createEditorStore(init: EditorInit): EditorStore {
  const first = init.document.timeline?.frames[0]?.id ?? null;
  const store = createStore<EditorStoreState>()((set, get) => ({
    profile: init.profile,
    history: createHistory(init.document, init.profile.limits, init.past),
    blobs: init.blobs,
    tool: init.tool,
    options: {},
    selection: startSelection(init.document),
    node: null,
    zoom: 1,
    frame: first,
    frameKeys: first ? { a: first, b: first } : null,
    scope: 'selection',
    reapply: null,
    flash: null,
    playing: false,
    onion: false,
    notice: null,
    help: false,
    engine: null,
    renderer: init.renderer,
    layersOpen: false,
    layerMenu: null,
    renaming: null,
    stroke: null,
    thumbs: null,
    reduction: null,

    apply(next, o = {}) {
      if ('ok' in next && !next.ok) {
        set({ notice: { kind: 'limit', refusal: next.refusal, adding: o.adding ?? null } });
        return false;
      }
      const s = get();
      // « Libre » grows when its content goes past an edge (spec « Format Libre »), within the same step
      const doc = growCanvas('ok' in next ? next.doc : next, s.profile, measureText);
      // the editor stays at the project's level until it opens compositions (add-draw-motion M13)
      const history = push(s.history, doc, PROJECT_LEVEL, o.gesture ?? null);
      if (history === s.history && !o.select) return true;
      set({ history, selection: present(history.present.doc, o.select ?? s.selection), reapply: null });
      return true;
    },
    undo() {
      const { history } = undo(get().history);
      set({ history, selection: present(history.present.doc, get().selection), reapply: null });
    },
    redo() {
      const { history } = redo(get().history);
      set({ history, selection: present(history.present.doc, get().selection), reapply: null });
    },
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
      const next = present(s.history.present.doc, ids);
      if (next.length !== s.selection.length || next.some((id, i) => id !== s.selection[i])) set({ selection: next });
    },
    addBlobs(blobs) {
      if (!blobs.size) return;
      set({ blobs: new Map([...get().blobs, ...blobs]) });
    },
    settle(doc) {
      const history = replacePresent(get().history, doc);
      if (history !== get().history) set({ history, selection: present(history.present.doc, get().selection) });
    },
    set,
  }));
  followTimeline(store);
  if (init.thumbs) store.setState({ thumbs: init.thumbs(store) });
  return store;
}

/** The blobs the document and these steps reference (what its host keeps with it). */
export function blobsOf(doc: DrawDocument, blobs: DrawBlobs, past: readonly Snapshot[] = []): DrawBlobs {
  const out = new Map<string, Blob>();
  for (const d of [doc, ...past.map(p => p.doc)])
    for (const id of Object.keys(d.assets)) {
      const b = blobs.get(id);
      if (b) out.set(id, b);
    }
  return out;
}

/** The undo steps its host may keep with the work: the newest `limits.keptHistory`, older first (0: none). */
export function keptPast(history: DrawHistory, profile: EditorProfile): readonly Snapshot[] {
  const n = profile.limits.keptHistory;
  return n > 0 ? history.past.slice(-n) : [];
}
