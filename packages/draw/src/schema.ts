// The drawing document v1 (openspec add-draw-app, design.md § 2): our JSON is the truth, the engine (Fabric) only a
// view of it. Coordinates are canvas pixels; a layer's content is in its own local plane, centred on its origin, and
// its transform `t` places that origin on the canvas (translate, rotate around it, scale, flip). Heavy bytes live
// apart, addressed by their content (`BlobId`). A field always written is required (nullable), never optional.
import { z } from 'zod';

const finite = z.number().finite();
const positive = finite.positive();
const nonNegative = finite.nonnegative();
const unit = finite.min(0).max(1);

/** A short random id, stable for the life of the element (`newId`). */
export const IdSchema = z.string().min(1).max(64);
/** The SHA-256 of the stored bytes (hex), proper to the project. */
export const BlobIdSchema = z.string().regex(/^[0-9a-f]{64}$/);
/** A colour with its alpha, lowercase: '#rrggbbaa' (`parseColour`, `formatColour`). */
export const RgbaSchema = z.string().regex(/^#[0-9a-f]{8}$/);
export const PtSchema = z.strictObject({ x: finite, y: finite });
export const RectSchema = z.strictObject({ x: finite, y: finite, w: nonNegative, h: nonNegative });

export const FORMAT_KEYS = ['free', 'square', 'wide', 'sticker', 'emoji', 'trump', 'back'] as const;
export const FormatKeySchema = z.enum(FORMAT_KEYS);
/** The bundled fonts (OFL), the handwritten ones first: their files and names are the editor's (`editor/fonts/`). */
export const FONT_KEYS = [
  'caveat',
  'patrick',
  'pacifico',
  'marker',
  'inter',
  'lora',
  'playfair',
  'bebas',
  'fredoka',
  'mono',
] as const;
export const FontKeySchema = z.enum(FONT_KEYS);
export const SHAPE_KINDS = [
  'rect',
  'ellipse',
  'triangle',
  'polygon',
  'star',
  'heart',
  'bubble',
  'line',
  'arrow',
] as const;
export const ShapeKindSchema = z.enum(SHAPE_KINDS);
export const LAYER_KINDS = ['vector', 'shape', 'text', 'ink', 'image', 'frames', 'zone'] as const;

/** Around the layer's centre (its local origin): rotation in degrees, scales > 0, the flips apart. */
export const TransformSchema = z.strictObject({
  x: finite,
  y: finite,
  rotation: finite,
  scaleX: positive,
  scaleY: positive,
  flipX: z.boolean(),
  flipY: z.boolean(),
  lockRatio: z.boolean(),
});

/** One eraser stroke, in the layer's local plane (the outline drawn by perfect-freehand). */
export const MaskStrokeSchema = z.strictObject({
  op: z.enum(['erase', 'restore']),
  pts: z.array(finite).refine(a => a.length % 2 === 0, 'pts: x,y pairs'),
  size: positive,
  hardness: unit,
});

export const EFFECT_KINDS = ['shadow', 'blur', 'gradient', 'glass', 'grain'] as const;
/** The layer's effects (ops/effects.ts). « Vitré » (`glass`): what lies under the layer, inside its shape, blurred
 *  (`blur`: a deviation, canvas px), the layer painted over it; « Grain »: a fixed noise over the layer, inside its
 *  shape (`amount` 0–1, `size`: a grain's side, local px). Both kinds came later: older documents simply have none. */
export const EffectSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('shadow'), dx: finite, dy: finite, blur: nonNegative, colour: RgbaSchema }),
  z.strictObject({ kind: z.literal('blur'), radius: nonNegative }),
  z.strictObject({
    kind: z.literal('gradient'),
    from: RgbaSchema,
    to: RgbaSchema,
    angle: finite,
    radial: z.boolean(),
  }),
  z.strictObject({ kind: z.literal('glass'), blur: nonNegative }),
  z.strictObject({ kind: z.literal('grain'), amount: unit, size: positive }),
]);

/** A Bézier node; its handles are relative to `p` (null: none, the segment is straight on that side). */
export const PathNodeSchema = z.strictObject({
  p: PtSchema,
  in: PtSchema.nullable(),
  out: PtSchema.nullable(),
  kind: z.enum(['corner', 'smooth', 'symmetric']),
});
export const StrokeSchema = z.strictObject({
  paint: RgbaSchema,
  width: nonNegative,
  join: z.enum(['round', 'miter', 'bevel']),
  cap: z.enum(['round', 'butt', 'square']),
});
export const SubpathSchema = z.strictObject({ nodes: z.array(PathNodeSchema).min(1), closed: z.boolean() });
export const PathSchema = z.strictObject({
  id: IdSchema,
  subpaths: z.array(SubpathSchema),
  fill: RgbaSchema.nullable(),
  stroke: StrokeSchema.nullable(),
  rule: z.enum(['nonzero', 'evenodd']),
});

export const InkStrokeSchema = z.strictObject({
  id: IdSchema,
  pts: z.array(finite).refine(a => a.length % 2 === 0, 'pts: x,y pairs'),
  size: positive,
  colour: RgbaSchema,
  smoothing: unit,
  thinning: finite.min(-1).max(1),
});

export const CellSchema = z.strictObject({
  base: z.discriminatedUnion('from', [
    z.strictObject({ from: z.literal('source'), index: z.number().int().nonnegative() }),
    z.strictObject({ from: z.literal('flat'), asset: BlobIdSchema }),
    z.strictObject({ from: z.literal('blank') }),
  ]),
  stamps: z.array(IdSchema),
});

/** Visible on the frames from `from` to `to`, bounds included, in the timeline's order; `{ empty: true }`: on none
 *  (every frame of its span was deleted: the layer is flagged in the list, not removed). */
export const FrameSpanSchema = z.union([
  z.strictObject({ from: IdSchema, to: IdSchema }),
  z.strictObject({ empty: z.literal(true) }),
]);

const base = {
  id: IdSchema,
  name: z.string().max(60),
  hidden: z.boolean(),
  locked: z.boolean(),
  opacity: unit,
  t: TransformSchema,
  mask: z.array(MaskStrokeSchema),
  effects: z.array(EffectSchema),
  /** Visible on these frames of the timeline (null: all of them). */
  span: FrameSpanSchema.nullable(),
};

export const LayerSchema = z.discriminatedUnion('kind', [
  z.strictObject({ ...base, kind: z.literal('vector'), items: z.array(PathSchema) }),
  z.strictObject({
    ...base,
    kind: z.literal('shape'),
    shape: ShapeKindSchema,
    w: nonNegative,
    h: nonNegative,
    /** A rectangle's corner radius (px). */
    corner: nonNegative,
    /** A polygon's sides, a star's branches. */
    sides: z.number().int().min(3).max(64),
    /** A star's inner radius, a fraction of the outer one. */
    inner: finite.min(0.05).max(1),
    fill: RgbaSchema.nullable(),
    stroke: StrokeSchema.nullable(),
  }),
  z.strictObject({
    ...base,
    kind: z.literal('text'),
    text: z.string().max(10_000),
    font: FontKeySchema,
    size: positive,
    weight: z.number().int().min(100).max(900),
    italic: z.boolean(),
    align: z.enum(['left', 'center', 'right']),
    lineHeight: positive,
    boxWidth: positive.nullable(),
    fill: RgbaSchema,
    stroke: StrokeSchema.nullable(),
  }),
  z.strictObject({ ...base, kind: z.literal('ink'), strokes: z.array(InkStrokeSchema) }),
  z.strictObject({
    ...base,
    kind: z.literal('image'),
    asset: BlobIdSchema,
    /** The stored picture's size; `crop` (in its pixels) the part shown. */
    w: positive,
    h: positive,
    crop: RectSchema.nullable(),
  }),
  z.strictObject({
    ...base,
    kind: z.literal('frames'),
    w: positive,
    h: positive,
    source: z.strictObject({ asset: BlobIdSchema, count: z.number().int().positive() }).nullable(),
    /** What each frame of the timeline shows, by frame id (a frame without a cell: transparent). */
    cells: z.record(IdSchema, CellSchema),
  }),
  z.strictObject({
    ...base,
    kind: z.literal('zone'),
    shape: z.enum(['rect', 'ellipse']),
    w: positive,
    h: positive,
    mode: z.enum(['blur', 'pixelate']),
    amount: positive,
  }),
]);

export const TimelineSchema = z.strictObject({
  /** In playing order, looping forever. */
  frames: z.array(z.strictObject({ id: IdSchema, ms: z.number().int().positive() })).min(1),
});
/** How a stamp is laid on its cell, in the cell's order: drawn over what is there, slipped under it, or erasing it. */
export const STAMP_MODES = ['over', 'under', 'erase'] as const;
/** An element mixed into frames, in the local plane of its animated layer (it moves with it). */
export const StampSchema = z.strictObject({ element: LayerSchema, mode: z.enum(STAMP_MODES) });
export const AssetSchema = z.strictObject({
  mime: z.string().min(1),
  w: z.number().int().positive(),
  h: z.number().int().positive(),
  bytes: z.number().int().nonnegative(),
});
/** An editor colour: a colour, or null — « Aucune » (no paint: no inside, no outline). Projects saved before it
 *  existed hold colours only, which this still reads. */
export const PaintSchema = RgbaSchema.nullable();
export const PaletteSchema = z.strictObject({
  primary: PaintSchema,
  secondary: PaintSchema,
  /** The colours before « Noir et blanc » (D): set by D only, given back by D again. */
  before: z.strictObject({ primary: PaintSchema, secondary: PaintSchema }).nullable(),
  /** The last colours chosen, the most recent first (`RECENT_COLOURS` at most). */
  recent: z.array(RgbaSchema),
});
export const ViewSchema = z.strictObject({
  grid: z.enum(['off', 'hidden', 'visible']),
  step: z.number().int().min(2).max(512),
  guides: z.boolean(),
});

export const DocumentSchema = z.strictObject({
  v: z.literal(1),
  canvas: z.strictObject({
    format: FormatKeySchema,
    width: z.number().int().min(1),
    height: z.number().int().min(1),
    /** null: nothing (transparent, a checkerboard on screen). */
    background: RgbaSchema.nullable(),
  }),
  /** From the bottom to the top. */
  layers: z.array(LayerSchema),
  /** null: a still picture. */
  timeline: TimelineSchema.nullable(),
  /** Elements mixed into frames, kept once (referenced by the cells of a `frames` layer). */
  stamps: z.record(IdSchema, StampSchema),
  assets: z.record(BlobIdSchema, AssetSchema),
  palette: PaletteSchema,
  view: ViewSchema,
});
