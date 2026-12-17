// The editor's state and its actions, as types (store.ts makes the store; store/ask.ts the windows waiting for an
// answer): what the features read and write through `useEditor` and the store's actions.
import type { StoreApi } from 'zustand';
import type {
  AnimInfo,
  DrawDocument,
  DrawHistory,
  Ease,
  EditorProfile,
  Id,
  LayerCopy,
  LayerKind,
  LevelPath,
  OpResult,
  Refusal,
  RichLayer,
  RichPatch,
  RunStyle,
  ToolId,
} from '@slopesque/draw';
import type { Flash, Reapply } from '../anim/reapply';
import type { ReductionAnswer, Refused } from '../anim/reduction';
import type { Scope } from '../anim/scope';
import type { FrameThumbs } from '../anim/thumbs';
import type { ChosenNode, DrawEngine } from '../engine/types';
import type { DrawBlobs, DrawRenderer } from '../engine/render-types';
import type { EditorHost } from '../host';
import type { FunnelOptions } from './funnel';
import type { LevelMemory } from './levels';

/** The window waiting for an answer: an imported animation past the limits, its reduction (anim/reduction.ts); a mix
 *  baked or a composition frozen, its confirmation (levels/bake.ts); « Faire évoluer », the window « Ajouter des
 *  images » (its length and rate, from the current frame; on a strip's selection of fewer than 3 frames, the frames
 *  inserted: motion/start.ts); « Enchaîner », the window « Enchaîner une évolution » on the layer (motion/chain.ts).
 *  The reduction and the confirmation carry the `answer` that ends the wait (`askEditor`). One at a time, never
 *  replaced (store/ask.ts). */
export type EditorAsk =
  | {
      kind: 'reduction';
      /** This window among the reductions asked (its React key: a queued one is a new window). */
      id: number;
      info: AnimInfo;
      admission: Refused;
      answer(a: ReductionAnswer): void;
    }
  | {
      kind: 'bake';
      title: string;
      text: string;
      /** « 24 images, ≈ 6,2 Mo ». */ figures: string;
      confirm: string;
      answer(yes: boolean): void;
    }
  | {
      kind: 'evolve';
      layers: Id[];
      from: Id;
      to: Id;
      /** How many frames that covers. */
      covers: number;
    }
  | {
      kind: 'evolveLength';
      layers: Id[];
      /** The « Début » (null: a still project, animated by the answer). */
      from: Id | null;
    }
  | { kind: 'chain'; layer: Id };

/** The editor's last copy: its number (the marker) and the layers. */
export interface CopiedLayers {
  token: string;
  copy: LayerCopy;
}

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
  /** The blobs the result brings (its new assets' pictures), kept in the same `set` as its step. */
  blobs?: DrawBlobs;
  /** Weighed first: past the profile's `limits.projectBytes`, refused (its notice `bytes`). */
  budget?: boolean;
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
  /** « Déplacer toute l'évolution »: the next gesture goes to the chosen layers' whole evolutions (the scope
   *  « Toutes » for it), then the mode ends (motion/whole.ts). */
  wholeMotion: boolean;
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
  /** The window waiting for an answer, if any (one at a time: store/ask.ts). */
  ask: EditorAsk | null;
  /** The layers copied last (Ctrl+C, « Copier »: layers/clipboard.ts), for this mounting. */
  copied: CopiedLayers | null;
  /** What the host adds (its marks, fonts, « ⋯ » section, rich text, history): host.ts. */
  host: EditorHost;
  /** The rich text being written (the « Texte » level, rich/): its layer, its text's last change and the blobs it
   *  brings; null: none. */
  writingRich: RichSession | null;
}

/** A rich layer written in the host's box. */
export interface RichSession {
  id: Id;
  patch: RichPatch | null;
  blobs: DrawBlobs;
  /** A box just drawn with the Texte tool, not in the drawing yet (added with its text when the writing ends; left
   *  empty, never); null: a layer of the drawing. */
  created: RichLayer | null;
  /** The style its text starts in while it is empty (the Texte tool's); null: the document's own. */
  start: RunStyle | null;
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
  /** The present replaced without a step of its own — what follows a step and belongs to it (a cell flattened, an
   *  animation of one frame made still: anim/upkeep.ts); its undo is the step's. A whole document, with the blobs it
   *  brings. */
  settle(doc: DrawDocument, blobs?: DrawBlobs): void;
  set(
    patch: Partial<
      Pick<
        EditorState,
        | 'zoom'
        | 'frame'
        | 'frameKeys'
        | 'scope'
        | 'lastEase'
        | 'wholeMotion'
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
        | 'ask'
        | 'copied'
        | 'reapply'
        | 'host'
        | 'writingRich'
      >
    >,
  ): void;
}

export type EditorStoreState = EditorState & EditorActions;
export type EditorStore = StoreApi<EditorStoreState>;
