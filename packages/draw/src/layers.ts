// New layers, one factory per kind: a fresh id, the next default name (« Rectangle 3 »), the transform at the given
// centre, no mask, no effect, visible on every frame, no evolution; the paints from the document's two colours by Paint's rule
// (palette.ts, COLOUR_RULE). Adding one to the document is `addLayer` (its limit is the profile's).
import { newId } from './ids.js';
import { transformAt } from './geometry/matrix.js';
import { LAYER_NAMES, nextName, SHAPE_NAMES } from './names.js';
import { inkColour } from './palette.js';
import type {
  BlobId,
  CompLayer,
  DrawDocument,
  TextFont,
  FramesLayer,
  ImageLayer,
  InkLayer,
  Layer,
  LayerBase,
  Path,
  Playback,
  RichDoc,
  RichLayer,
  ShapeKind,
  ShapeLayer,
  Stroke,
  TextBox,
  TextLayer,
  Timeline,
  Transform,
  VAlign,
  VectorLayer,
  ZoneLayer,
} from './types.js';

/** Where a new layer goes: its centre on the canvas, and any other part of its transform. */
export type Placement = { x: number; y: number } & Partial<Transform>;

function base(doc: Pick<DrawDocument, 'layers'>, name: string, at: Placement, bare = false): LayerBase {
  const t = transformAt(at.x, at.y);
  return {
    id: newId(),
    name: nextName(doc.layers, name, bare),
    hidden: false,
    locked: false,
    opacity: 1,
    t: {
      x: at.x,
      y: at.y,
      rotation: at.rotation ?? t.rotation,
      scaleX: at.scaleX ?? t.scaleX,
      scaleY: at.scaleY ?? t.scaleY,
      flipX: at.flipX ?? t.flipX,
      flipY: at.flipY ?? t.flipY,
      lockRatio: at.lockRatio ?? t.lockRatio,
    },
    mask: [],
    effects: [],
    span: null,
    motion: null,
    pin: null,
  };
}

/** A stroke of the secondary colour (round joins and caps). */
export const strokeOf = (paint: string, width: number): Stroke => ({ paint, width, join: 'round', cap: 'round' });

const SHAPE_DEFAULTS = { corner: 0, polygonSides: 6, starBranches: 5, inner: 0.45 } as const;

/** A shape: inside the primary (a line and an arrow have none), outline the secondary (`strokeWidth` 0: none);
 *  « Aucune » (null) in a colour leaves that part out. */
export function makeShape(
  doc: DrawDocument,
  s: { shape: ShapeKind; w: number; h: number; strokeWidth: number; corner?: number; sides?: number; inner?: number },
  at: Placement,
): ShapeLayer {
  const open = s.shape === 'line' || s.shape === 'arrow';
  const { primary, secondary } = doc.palette;
  return {
    ...base(doc, SHAPE_NAMES[s.shape], at),
    kind: 'shape',
    shape: s.shape,
    w: s.w,
    h: s.h,
    corner: s.corner ?? SHAPE_DEFAULTS.corner,
    sides: s.sides ?? (s.shape === 'star' ? SHAPE_DEFAULTS.starBranches : SHAPE_DEFAULTS.polygonSides),
    inner: s.inner ?? SHAPE_DEFAULTS.inner,
    fill: open ? null : primary,
    stroke: secondary !== null && (s.strokeWidth > 0 || open) ? strokeOf(secondary, Math.max(s.strokeWidth, 1)) : null,
  };
}

/** A text, in the secondary colour (the primary, or black, when that is « Aucune »); with a `box`, a text box (its
 *  lines wrap in it: geometry/text-box.ts), else a point text. */
export function makeText(
  doc: DrawDocument,
  s: { text: string; font: TextFont; size: number; weight: number; italic: boolean; align: TextLayer['align'] },
  at: Placement,
  box: TextBox | null = null,
): TextLayer {
  return {
    ...base(doc, LAYER_NAMES.text, at),
    kind: 'text',
    ...s,
    lineHeight: 1.16,
    box,
    fill: inkColour(doc.palette, 'secondary'),
    stroke: null,
  };
}

/** An empty ink layer (its strokes: the brush's, in the primary colour). */
export const makeInk = (doc: DrawDocument, at: Placement): InkLayer => ({
  ...base(doc, LAYER_NAMES.ink, at),
  kind: 'ink',
  strokes: [],
});

/** A vector of the given paths (their points in the layer's local plane). */
export const makeVector = (doc: DrawDocument, items: Path[], at: Placement): VectorLayer => ({
  ...base(doc, LAYER_NAMES.vector, at),
  kind: 'vector',
  items,
});

/** An image (its stored size; ratio locked, the default). */
export const makeImage = (
  doc: Pick<DrawDocument, 'layers'>,
  s: { asset: BlobId; w: number; h: number },
  at: Placement,
): ImageLayer => {
  const b = base(doc, LAYER_NAMES.image, at);
  return { ...b, t: { ...b.t, lockRatio: at.lockRatio ?? true }, kind: 'image', ...s, crop: null };
};

/** An animated layer (« Animation », then « Animation 2 »): its cells by frame id. */
export const makeFrames = (
  doc: DrawDocument,
  s: { w: number; h: number; source: FramesLayer['source']; cells: FramesLayer['cells'] },
  at: Placement,
): FramesLayer => ({ ...base(doc, LAYER_NAMES.frames, at, true), kind: 'frames', ...s });

/** The fields every layer kind shares, copied from a layer (every conversion from one kind to another starts from it, so
 *  a common field added to the schema is carried everywhere by listing it here once). */
export const baseOf = (l: Layer): LayerBase => ({
  id: l.id,
  name: l.name,
  hidden: l.hidden,
  locked: l.locked,
  opacity: l.opacity,
  t: l.t,
  mask: l.mask,
  effects: l.effects,
  span: l.span,
  motion: l.motion,
  pin: l.pin,
});

/** A blurring (or pixelating) zone. */
export const makeZone = (
  doc: DrawDocument,
  s: { shape: ZoneLayer['shape']; w: number; h: number; mode: ZoneLayer['mode']; amount: number },
  at: Placement,
): ZoneLayer => ({ ...base(doc, LAYER_NAMES.zone, at), kind: 'zone', ...s });

/** A rich text (« Texte riche 1 »): its box, its text, fitted, its picture its host's to make. */
export const makeRich = (
  doc: DrawDocument,
  s: { w: number; h: number; doc: RichDoc; valign: VAlign },
  at: Placement,
): RichLayer => ({
  ...base(doc, LAYER_NAMES.rich, at),
  kind: 'rich',
  ...s,
  fit: { on: true, scale: 1 },
  picture: null,
  pictureKey: null,
});

/** A composition of these layers and this timeline (its frame ids new in the document), neutral: at the canvas'
 *  centre, unturned, scale 1 — its matrix the identity, nothing moves (levels/tree.ts, `compMatrix`); named `name`,
 *  else « Composition 1 »… (`ops/comp.ts` makes one from chosen layers). */
export function makeComp(
  doc: DrawDocument,
  s: { layers: Layer[]; timeline: Timeline; playback: Playback },
  name?: string,
): CompLayer {
  const b = base(doc, LAYER_NAMES.comp, { x: doc.canvas.width / 2, y: doc.canvas.height / 2 });
  return { ...b, name: name ?? b.name, kind: 'comp', ...s };
}
