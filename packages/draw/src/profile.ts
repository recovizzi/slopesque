// The editor's profile (design.md § 5; add-book-app design.md § 3): what one mounting of the editor allows — its
// tools, its limits, its formats, the animation, the mixing, the effects, the imports, the grid, the help, the
// arrows' step, the rich text layer. The editor shows only what its profile allows and the model's operations take
// their limits from it, never from a constant. Dessin uses FULL_PROFILE; a book's page a smaller one (its host's), an
// activity will mount the same editor with its own.
import { RICH_SIZE } from './rich-text.js';
import type { EffectKind, FormatKey } from './types.js';

/** Every tool of the editor (its registry has one `ToolDef` per id). */
export const TOOL_IDS = [
  'select',
  'points',
  'pen',
  'brush',
  'eraser',
  'shapes',
  'text',
  'insert',
  'bucket',
  'eyedropper',
  'canvas',
  'zone',
  'hand',
  'zoom',
] as const;
export type ToolId = (typeof TOOL_IDS)[number];

/** The limits of an animated project (animation.md § 1.6). */
export interface AnimLimits {
  /** The longest side of an animated canvas (px). */
  side: number;
  frames: number;
  /** The total length (ms). */
  ms: number;
  /** Decoded pixels at most (frames × width × height), and on a modest device (`deviceMemory` ≤ 4). */
  pixels: number;
  modestPixels: number;
  /** A frame's delay (ms): from `min` to `max` by `step`; a new frame gets `initial`. */
  delay: { min: number; max: number; step: number; initial: number };
  /** Reducing an imported animation's size stops at this longest side (px; a smaller one is never enlarged). */
  reducedSide: number;
  /** « Faire évoluer » and its banner (false: an evolving layer still plays, its steps are not edited). */
  evolution: boolean;
}

export interface EditorLimits {
  /** Layers of one level (the project, each composition). */
  layers: number;
  /** Layers of the whole project: every layer of the tree, a composition included (`countLayers`). */
  allLayers: number;
  /** The most a project weighs (bytes: its document and the blobs it references, `projectBytes`); an import or a mix
   *  that would go past it is refused before it enters the project. */
  projectBytes: number;
  /** The longest side of a canvas (px; « Libre » grows up to it). */
  side: number;
  /** Undo steps kept, and the bytes of blobs the history may retain. */
  history: number;
  historyBytes: number;
  /** The newest undo steps the host keeps with the work (reopened, they can be undone; 0: none). */
  keptHistory: number;
  /** Strokes in one ink layer. */
  inkStrokes: number;
}

/** A length the help writes the arrows' move in: its name and how many document px it is. */
export interface NudgeUnit {
  name: 'px' | 'mm';
  px: number;
}

export interface EditorProfile {
  tools: readonly ToolId[];
  limits: EditorLimits;
  formats: readonly FormatKey[];
  /** null: no timeline (no animation, no animated import). */
  animation: AnimLimits | null;
  /** Compositions (« Animer ce calque »): how many may nest under the project; null: none (a composition in a
   *  document still plays as a layer, it is neither made nor opened). */
  comp: { depth: number } | null;
  mix: { vector: boolean; booleans: boolean; raster: boolean };
  effects: readonly EffectKind[];
  imports: { paste: boolean; drop: boolean; svg: boolean; animated: boolean };
  grid: boolean;
  help: boolean;
  /** The arrows' move (document px): a press, and a press with Maj; `unit`: the length the help says them in. */
  nudge: { step: number; far: number; unit: NudgeUnit };
  /** The rich text layer (its writing, the conversions to and from a text; its fitting and vertical alignment
   *  offered or not); null: none — a rich layer received shows by its picture, moves and turns like any layer. */
  rich: { fit: boolean; valign: boolean } | null;
  /** Texts' sizes are points, the rich text's unit (TEXT_PT): how many document px a point is (`pxPerPt`), and the
   *  Texte tool's first size. A text layer keeps its size in document px; the Texte tool shows and takes points. */
  text: { pxPerPt: number; size: number };
}

/** The sizes a text takes, in points: the rich text's bounds. */
export const TEXT_PT = RICH_SIZE;

/** A point in the Dessin's px: CSS's (96 px per inch), a size in points looks its size at 100 %. */
export const CSS_PX_PER_PT = 96 / 72;

/** The formats a person chooses (« Fixe » is a host's: never offered). */
export const DRAW_FORMATS: readonly FormatKey[] = ['free', 'square', 'wide', 'sticker', 'emoji', 'trump', 'back'];

export const ANIM_LIMITS: AnimLimits = {
  side: 800,
  frames: 150,
  ms: 20_000,
  pixels: 40_000_000,
  modestPixels: 20_000_000,
  delay: { min: 20, max: 10_000, step: 10, initial: 100 },
  reducedSide: 320,
  evolution: true,
};

/** What a Dessin project weighs at most (40 MB). */
export const PROJECT_BYTES = 40 * 1024 * 1024;

/** The longest side of any canvas. */
export const MAX_SIDE = 2048;

export const FULL_PROFILE: EditorProfile = {
  tools: TOOL_IDS,
  limits: {
    layers: 10,
    allLayers: 40,
    projectBytes: PROJECT_BYTES,
    side: MAX_SIDE,
    history: 50,
    historyBytes: 150 * 1024 * 1024,
    keptHistory: 10,
    inkStrokes: 500,
  },
  formats: DRAW_FORMATS,
  animation: ANIM_LIMITS,
  comp: { depth: 3 },
  mix: { vector: true, booleans: true, raster: true },
  effects: ['shadow', 'gradient', 'blur', 'glass', 'grain'],
  imports: { paste: true, drop: true, svg: true, animated: true },
  grid: true,
  help: true,
  nudge: { step: 1, far: 10, unit: { name: 'px', px: 1 } },
  rich: null,
  text: { pxPerPt: CSS_PX_PER_PT, size: 48 },
};

/** A frame delay brought into the limits: rounded to the step, between min and max. */
export function clampDelay(ms: number, anim: AnimLimits): number {
  const { min, max, step } = anim.delay;
  if (!Number.isFinite(ms)) return anim.delay.initial;
  return Math.max(min, Math.min(max, Math.round(ms / step) * step));
}
