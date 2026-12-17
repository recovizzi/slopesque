// A tool of the editor (design.md § 7): one file per tool (tools/<tool>.ts(x)) exports its `ToolDef`, and one line of
// registry.ts lists it. Everything the editor shows of a tool comes from its definition, filtered by the profile: the
// column (`group: 'main'`) and the « ⋯ » (`rare`), its icon and label (`look`: from its options — Formes shows the
// chosen shape), its keys, its options bar (`Options`, a component reading the editor's store), its section of the
// help. Its behaviour: `engine`, the engine's mode while it is active — `select`, `points` and `text` are the engine's
// own; `pointer` hands the gestures to the tool's `pointer(ctx)`, a session made each time the tool becomes active,
// which previews what it draws and applies the model's operations when the gesture ends.
import type { ComponentType, ReactNode } from 'react';
import type { IconName } from '../../../../design';
import type {
  DrawDocument,
  EditorProfile,
  Guide,
  Id,
  LayerKind,
  OpResult,
  Pt,
  Rgba,
  RichLayer,
  RunStyle,
  TextLayer,
  ToolId,
} from '@slopesque/draw';
import type { Reapply } from '../anim/reapply';
import type { DrawEngine, EngineMode, EnginePointer, Preview, ViewControl } from '../engine/types';
import type { KeyLike } from '../keymap';
import type { ApplyOptions, ChosenStroke, EditorStore } from '../store/state';
import type { OptionsProps } from './option-parts';

/** A key that chooses the tool (`shift`: with Maj), and the options it sets with it (R: Formes, rectangle). */
export interface ToolKey<O extends object> {
  key: string;
  shift?: boolean;
  /** What the key does, for the help and the tooltips (« Rectangle »). */
  label: string;
  options?: Partial<O>;
}

interface ToolLook {
  icon: IconName;
  label: string;
}

/** What a pointer tool may do: read the document and its options, show a preview, apply operations. */
export interface ToolContext<O extends object> {
  readonly profile: EditorProfile;
  doc(): DrawDocument;
  options(): O;
  selection(): readonly Id[];
  apply(next: DrawDocument | OpResult, o?: ApplyOptions): boolean;
  preview(p: Preview | null): void;
  /** A point snapped to the guides (the other layers, the board) and to the grid, as the document's view says;
   *  `free` (Ctrl): as it is. */
  snap(p: Pt, free: boolean): Pt & { guides: Guide[] };
  /** The layer limit reached: says so (the limit's message, the layer kind that could not be added) and returns true. */
  refuseFull(adding: LayerKind): boolean;
  readonly view: ViewControl;
  /** Closes the gesture under way: the next change is a new step (a drag applied at each move, then released). */
  endGesture(): void;
  /** The top visible layer under a document point (the engine's). */
  hit(p: Pt): Id | null;
  /** The colour shown at a document point (null: off the board). */
  sample(p: Pt): Rgba | null;
  /** The ink stroke chosen inside its layer, and choosing one (null: none). */
  stroke(): ChosenStroke | null;
  chooseStroke(s: ChosenStroke | null): void;
  /** Writes a new text on the canvas (the engine's `write`; its end: one operation, writing.ts). */
  write(layer: TextLayer): void;
  /** The editor writes rich texts (its profile and its host's plug-in): a text box drawn is a rich one. */
  writesRich(): boolean;
  /** Writes a new rich text box in the host's box, its text starting in `start` (rich/session.ts: added with its
   *  text when the writing ends, one operation; left empty, never added). */
  writeRich(layer: RichLayer, start: RunStyle): void;
  /** The strip's scope (frame ids in order; none: a still document): where a stroke on an animated layer goes
   *  (anim/paint.ts). */
  frames(): readonly Id[];
  /** The index of the open level's current frame (null: a still level). */
  frame(): number | null;
  /** Offers the stroke just applied again on the frames of the selection or of the strip that missed it
   *  (« Aussi sur », anim/reapply.ts). */
  remember(r: Reapply): void;
}

/** A pointer tool's session: the gestures while it is active (`cancel`: Échap, or another tool chosen). */
export interface PointerTool {
  down(e: EnginePointer): void;
  move(e: EnginePointer): void;
  up(e: EnginePointer): void;
  cancel?(): void;
  /** A key while the tool is active, before the editor's shortcuts: true when the tool took it (the pen's Entrée). */
  key?(e: KeyLike): boolean;
}

export interface ToolHelp {
  /** What the tool does, its gestures (French; the help window lays it out). */
  body: ReactNode;
}

export interface ToolDef<O extends object = object> {
  id: ToolId;
  label: string;
  icon: IconName;
  group: 'main' | 'rare';
  /** Its keys, its own first (V); others may set options (R, O, L, Maj+L for Formes). */
  keys: readonly ToolKey<O>[];
  defaults: O;
  engine: EngineMode;
  /** Its icon and label from its options (default: `icon`, `label`). */
  look?(options: O): ToolLook;
  pointer?(ctx: ToolContext<O>): PointerTool;
  /** What the tool keeps in line with the editor while its profile has it, whichever tool is active (the brush's
   *  stroke choice): started when the engine mounts, the returned function stops it. */
  attach?(store: EditorStore, engine: DrawEngine): () => void;
  /** Its options bar's content (nothing to show: render nothing); `compact` in a narrow panel (option-parts.tsx). */
  Options?: ComponentType<OptionsProps>;
  help: ToolHelp;
}

/** A tool's definition, typed by its options. */
export const defineTool = <O extends object>(def: ToolDef<O>): ToolDef<O> => def;

/** A key's name in the help and the tooltips: « V », « Maj+L ». */
export const keyName = (k: { key: string; shift?: boolean }) => `${k.shift ? 'Maj+' : ''}${k.key.toUpperCase()}`;
