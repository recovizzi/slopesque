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
import { createStore, type StoreApi } from 'zustand';
import {
  createHistory,
  endGesture,
  push,
  redo,
  replacePresent,
  undo,
  PROJECT_LEVEL,
  type DrawDocument,
  type DrawHistory,
  type Ease,
  type EditorProfile,
  type Id,
  type LayerKind,
  type LevelPath,
  type OpResult,
  type Refusal,
  type Snapshot,
  type ToolId,
} from '@slopesque/draw';
import type { Reapply, Flash } from '../anim/reapply';
import type { ReductionAsk } from '../anim/reduction';
import type { BakeAsk } from '../levels/bake';
import type { CopiedLayers } from '../layers/clipboard';
import type { EvolveAsk } from '../motion/start';
import type { Scope } from '../anim/scope';
import type { FrameThumbs } from '../anim/thumbs';
import type { ChosenNode, DrawEngine, DrawRenderer } from '../engine/types';
import { followTimeline, startSelection } from '../anim/follow';
import { funnel, type FunnelOptions } from './funnel';
import { enterLevel, goToStep, leaveLevel } from './level-moves';
import { levelDoc, presentIn, type LevelMemory } from './levels';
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
  /** « Réduire à 800 px »: what it does after (default: « Animer », resized). */
  retry?: () => void;
}

export interface ApplyOptions extends FunnelOptions {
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
  /** The whole document's history; read the document through store/levels.ts (`rootDoc`, `levelDoc`, `frameDoc`). */
  history: DrawHistory;
  /** The open level: `[]` the project, else the ids of the compositions down to it (add-draw-motion § 11). */
  level: LevelPath;
  /** What the other levels keep (their frame, strip selection, scope, chosen layers), by `levelKey`: given back when
   *  the editor comes back to them. */
  levels: ReadonlyMap<string, LevelMemory>;
  /** Every blob the history may need (an undo brings a picture back); `onChange` gets those of the present. */
  blobs: DrawBlobs;
  tool: ToolId;
  /** Each tool's options, once changed (else its defaults: tools/options.ts). */
  options: Partial<Record<ToolId, object>>;
  /** The open level's chosen layers. */
  selection: readonly Id[];
  /** The node chosen with Points (it counts while its layer is chosen and the tool is Points). */
  node: ChosenNode | null;
  /** The view's zoom, as the zoom's round shows it. */
  zoom: number;
  /** The open level's current frame (null: a still level). */
  frame: Id | null;
  /** The strip's selection, from key `a` to key `b` (one frame: a = b; null: a still level); it stays put while the
   *  animation plays (anim/selection.ts). */
  frameKeys: FrameKeys | null;
  /** The open level's strip scope: the frames the next action goes to (anim/scope.ts); `selection` at each opening
   *  of a project and at a level's first visit. */
  scope: Scope;
  /** The next evolution's ease: the last one chosen (« Faire évoluer », add-draw-motion § 6.1). */
  lastEase: Ease;
  /** « Voir le reste » in a composition: the rest of the project dimmed or hidden (add-draw-motion § 11). */
  rest: 'dim' | 'hidden';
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
  /** The layers panel: open (narrow or low: its drawer), folded on its title (wide: spec « Calques : replier le
   *  panneau »), the layer whose « ⋯ » is open, the one being renamed. */
  layersOpen: boolean;
  layersFolded: boolean;
  layerMenu: Id | null;
  renaming: Id | null;
  /** The ink stroke chosen inside its layer (null: none; one that left the document counts for none). */
  stroke: ChosenStroke | null;
  /** The frame strip's thumbnails (null: none, a test) — add-draw-app 4.6. */
  readonly thumbs: FrameThumbs | null;
  /** Waiting for an answer (set by `store.setState`): an imported animation past the limits, its reduction window
   *  (anim/reduction.ts); a mix baked, a composition frozen, its confirmation (levels/bake.ts). */
  reduction: ReductionAsk | null;
  bake: BakeAsk | null;
  /** Set by `store.setState`: « Faire évoluer » on fewer than 3 frames, the window « Ajouter des images » (motion/start.ts);
   *  « Enchaîner », the window « Enchaîner une évolution » on the layer (motion/chain.ts). */
  evolveAsk: EvolveAsk | null;
  chainAsk: { layer: Id } | null;
  /** The layers copied last (Ctrl+C, « Copier »: layers/clipboard.ts; set by `store.setState`), for this mounting. */
  copied: CopiedLayers | null;
}

export interface EditorActions {
  /** A result of an operation (an `OpResult` refused: its notice, nothing changes) through the commit funnel, built
   *  on the frame view unless `o.on` says otherwise (store/funnel.ts); true when applied. */
  apply(next: DrawDocument | OpResult, o?: ApplyOptions): boolean;
  /** Undoes the last step, wherever it was made: the editor goes to its level. */
  undo(): void;
  /** Redoes the next step: the editor goes to its level. */
  redo(): void;
  /** Opens the level at `path` (a composition below: entered, from level to level; above: left, from level to
   *  level, each parent fitted to its composition). False when it does not exist or is the open one. */
  enterLevel(path: LevelPath): boolean;
  /** Goes up one level (« ✓ Appliquer », Échap with nothing else to do, the breadcrumb): the parent fitted to the
   *  composition when it was still or of one frame (`fitParentTimeline`, one step). False at the project. */
  leaveLevel(): boolean;
  /** Closes the gesture under way: the next change is a new step. */
  endGesture(): void;
  setTool(tool: ToolId): void;
  setOptions(tool: ToolId, patch: object): void;
  select(ids: readonly Id[]): void;
  addBlobs(blobs: DrawBlobs): void;
  /** The present replaced without a step of its own — what follows a step and belongs to it (a cell flattened, an
   *  animation of one frame made still: anim/upkeep.ts); its undo is the step's. A whole document. */
  settle(doc: DrawDocument): void;
  set(
    patch: Partial<
      Pick<
        EditorState,
        | 'zoom'
        | 'frame'
        | 'frameKeys'
        | 'scope'
        | 'lastEase'
        | 'rest'
        | 'flash'
        | 'playing'
        | 'onion'
        | 'notice'
        | 'help'
        | 'engine'
        | 'node'
        | 'stroke'
        | 'layersOpen'
        | 'layersFolded'
        | 'layerMenu'
        | 'renaming'
      >
    >,
  ): void;
}

export type EditorStoreState = EditorState & EditorActions;
export type EditorStore = StoreApi<EditorStoreState>;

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
    reduction: null,
    bake: null,
    evolveAsk: null,
    chainAsk: null,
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
      const history = replacePresent(s.history, doc);
      if (history !== s.history)
        set({ history, selection: presentIn(levelDoc({ history, level: s.level }), s.selection) });
    },
    set,
  }));
  followTimeline(store);
  if (init.thumbs) store.setState({ thumbs: init.thumbs(store) });
  return store;
}
