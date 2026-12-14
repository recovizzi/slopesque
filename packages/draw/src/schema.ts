// The drawing document v3 (openspec add-book-app, design.md § 3: a layer's `pin`, the `fixed` format, the `rich` kind;
// v2: add-draw-motion, design.md § 1; v1: add-draw-app, design.md § 2): our JSON is
// the truth, the engine (Fabric) only a view of it. Coordinates are canvas pixels; a layer's content is in its own
// local plane, centred on its origin, and its transform `t` places that origin on its level's plane (translate,
// rotate around it, scale, flip). A composition (`comp`) CONTAINS its layers and its timeline: a level like the
// project, its plane the canvas (its layers in canvas pixels), placed in its parent by its `t` around the canvas'
// centre (levels/tree.ts, `compMatrix`). Every layer carries its evolution (`motion`). Heavy bytes live apart,
// addressed by their content (`BlobId`). A field always written is required (nullable), never optional. A v1 or v2
// document is read through `upgradeDocument` (upgrade.ts) before this schema.
import { z } from 'zod';
import {
  AssetSchema,
  BlobIdSchema,
  CellSchema,
  DOCUMENT_VERSION,
  EffectSchema,
  FormatKeySchema,
  FrameSpanSchema,
  IdSchema,
  InkStrokeSchema,
  MaskStrokeSchema,
  NAME_MAX,
  PaletteSchema,
  PathSchema,
  PinSchema,
  positive,
  RectSchema,
  RgbaSchema,
  shapeFields,
  textFields,
  TimelineSchema,
  TransformSchema,
  unit,
  ViewSchema,
} from './schema/parts.js';
import { MotionSchema } from './schema/motion.js';
import { RichDocSchema, VALIGNS } from './schema/rich.js';

export * from './schema/parts.js';
export * from './schema/motion.js';
export * from './schema/rich.js';

export const LAYER_KINDS = ['vector', 'shape', 'text', 'ink', 'image', 'frames', 'zone', 'rich', 'comp'] as const;
/** How a composition plays in its parent: « En boucle », or « Une fois (puis la dernière image) ». */
export const PLAYBACKS = ['loop', 'once'] as const;

const base = {
  id: IdSchema,
  name: z.string().max(NAME_MAX),
  hidden: z.boolean(),
  locked: z.boolean(),
  opacity: unit,
  t: TransformSchema,
  mask: z.array(MaskStrokeSchema),
  effects: z.array(EffectSchema),
  /** Visible on these frames of its level's timeline (null: all of them). */
  span: FrameSpanSchema.nullable(),
  /** Its evolution (null: none); always written. */
  motion: MotionSchema.nullable(),
  /** Pinned at the bottom of its level (`bottom`: its background, always first; null: free). */
  pin: PinSchema.nullable(),
};

/** The layers without content of their own: every kind but the composition. */
export const LeafLayerSchema = z.discriminatedUnion('kind', [
  z.strictObject({ ...base, kind: z.literal('vector'), items: z.array(PathSchema) }),
  z.strictObject({ ...base, kind: z.literal('shape'), ...shapeFields }),
  z.strictObject({ ...base, kind: z.literal('text'), ...textFields }),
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
    /** What each frame of its level's timeline shows, by frame id (a frame without a cell: transparent). */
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
  z.strictObject({
    ...base,
    kind: z.literal('rich'),
    /** Its box (local px, centred on its origin): the text wraps in it. */
    w: positive,
    h: positive,
    /** Its text, of the rich text's « livre » dialect (schema/rich.ts). */
    doc: RichDocSchema,
    valign: z.enum(VALIGNS),
    /** Its fitting: on, every size of the text scaled by `scale` (≤ 1) for it to hold in the box. */
    fit: z.strictObject({ on: z.boolean(), scale: z.number().finite().positive().max(1) }),
    /** Its picture at rest, made by its host (a blob of the document; null: none yet), and the key of what it was
     *  made from (its host's: the text, the box, the fonts, the renderer's version). */
    picture: BlobIdSchema.nullable(),
    pictureKey: z.string().min(1).max(256).nullable(),
  }),
]);

type LeafLayer = z.infer<typeof LeafLayerSchema>;
const compFields = {
  ...base,
  kind: z.literal('comp'),
  /** Its level's timeline (never null: one frame at least); its frame ids unique in the whole document. */
  timeline: TimelineSchema,
  playback: z.enum(PLAYBACKS),
};
/** A composition: its own fields, then its layers (from the bottom to the top), any kind, compositions included. */
export type CompLayer = z.infer<z.ZodObject<typeof compFields>> & { layers: Layer[] };
export type Layer = LeafLayer | CompLayer;

const CompLayerSchema = z.strictObject({
  ...compFields,
  get layers(): z.ZodArray<z.ZodType<Layer>> {
    return z.array(LayerSchema);
  },
});

/** Any layer (recursive: a composition holds layers). */
export const LayerSchema: z.ZodType<Layer> = z.discriminatedUnion('kind', [
  ...LeafLayerSchema.options,
  CompLayerSchema,
]);

/** How a stamp is laid on its cell, in the cell's order: drawn over what is there, slipped under it, or erasing it. */
export const STAMP_MODES = ['over', 'under', 'erase'] as const;
/** An element mixed into frames, in the local plane of its animated layer (it moves with it); never a composition,
 *  never with an evolution (document.ts). */
export const StampSchema = z.strictObject({ element: LayerSchema, mode: z.enum(STAMP_MODES) });

export const DocumentSchema = z.strictObject({
  v: z.literal(DOCUMENT_VERSION),
  canvas: z.strictObject({
    format: FormatKeySchema,
    width: z.number().int().min(1),
    height: z.number().int().min(1),
    /** null: nothing (transparent, a checkerboard on screen). */
    background: RgbaSchema.nullable(),
  }),
  /** The project's layers, from the bottom to the top. */
  layers: z.array(LayerSchema),
  /** The project's timeline (null: a still picture). */
  timeline: TimelineSchema.nullable(),
  /** Elements mixed into frames, kept once (referenced by the cells of `frames` layers, at any level). */
  stamps: z.record(IdSchema, StampSchema),
  assets: z.record(BlobIdSchema, AssetSchema),
  palette: PaletteSchema,
  view: ViewSchema,
});
