// The parts of the drawing document (schema.ts): numbers, ids, colours, transforms, paths, strokes, effects, cells,
// spans, the timeline, the palette and the view — what the layers, the motion steps (schema/motion.ts) and the
// document are made of. Coordinates are canvas pixels; a field always written is required (nullable), never optional.
import { FONT_KEYS } from '@slopesque/shared';
import { z } from 'zod';
import { VALIGNS } from './rich.js';

/** The document version this model writes (v3: a layer's `pin`, the `fixed` format, the `rich` kind). */
export const DOCUMENT_VERSION = 3;
/** The longest layer name, and the longest text a layer holds. */
export const NAME_MAX = 60;
export const TEXT_MAX = 10_000;
/** A text's weight, in hundreds. */
export const WEIGHT_RANGE = { min: 100, max: 900 } as const;

const finite = z.number().finite();
export const positive = finite.positive();
const nonNegative = finite.nonnegative();
export const unit = finite.min(0).max(1);

/** A short random id, stable for the life of the element (`newId`). */
export const IdSchema = z.string().min(1).max(64);
/** The SHA-256 of the stored bytes (hex), proper to the project. */
export const BlobIdSchema = z.string().regex(/^[0-9a-f]{64}$/);
/** A colour with its alpha, lowercase: '#rrggbbaa' (`parseColour`, `formatColour`). */
export const RgbaSchema = z.string().regex(/^#[0-9a-f]{8}$/);
export const PtSchema = z.strictObject({ x: finite, y: finite });
export const RectSchema = z.strictObject({ x: finite, y: finite, w: nonNegative, h: nonNegative });

/** The canvas formats; `fixed`: a size its host gives at the creation, never changed by the editor (a book's page). */
export const FORMAT_KEYS = ['free', 'square', 'wide', 'sticker', 'emoji', 'trump', 'back', 'fixed'] as const;
export const FormatKeySchema = z.enum(FORMAT_KEYS);
/** The bundled fonts: their keys are shared (`@slopesque/shared`), their files and names are the editor's. */
export { FONT_KEYS };
export const FontKeySchema = z.enum(FONT_KEYS);
/** What starts the key of a font a host brings: the stored encoding of a text layer's font. */
export const HOST_FONT_PREFIX = 'book:';
/** The longest name of a font a host brings. */
export const FONT_NAME_MAX = 120;
/** A font a text is written in: a bundled one (its key), or one its host brings (`book:` then its family name: a
 *  book's imported font, its bytes the host's), compared and kept as a string. */
export const TextFontSchema = z.union([
  FontKeySchema,
  z.templateLiteral([HOST_FONT_PREFIX, z.string().min(1).max(FONT_NAME_MAX)]),
]);
/** A font its host brings, as a text layer keeps it. */
export type HostFont = `${typeof HOST_FONT_PREFIX}${string}`;
/** The text layer's key of a host's font, by its family name. */
export const hostFontKey = (family: string): HostFont => `${HOST_FONT_PREFIX}${family}`;
/** Whether a text layer's font is one its host brings (not a bundled one). */
export const isHostFont = (f: string): f is HostFont => f.startsWith(HOST_FONT_PREFIX);
/** A host's font's family name. */
export const hostFamily = (f: HostFont): string => f.slice(HOST_FONT_PREFIX.length);
/** Where a layer is pinned: `bottom`, the level's background — always first, nothing under it, one per level. */
export const PINS = ['bottom'] as const;
export const PinSchema = z.enum(PINS);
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
 *  shape (`amount` 0–1, `size`: a grain's side, local px). */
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

/** A shape's own fields (a shape layer's, and its motion steps' poses). */
export const shapeFields = {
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
};

/** A text's box (local px, centred on its origin): its lines wrap at its width, and every size of the text shrinks by
 *  one scale for them to hold in its height (geometry/text-box.ts); the text sits at its top, middle or bottom
 *  (`valign`, as a rich layer's). */
export const TextBoxSchema = z.strictObject({ w: positive, h: positive, valign: z.enum(VALIGNS) });

/** A text's own fields (a text layer's, and its motion steps' poses); `box` null: a point text, its lines as written. */
export const textFields = {
  text: z.string().max(TEXT_MAX),
  font: TextFontSchema,
  size: positive,
  weight: z.number().int().min(WEIGHT_RANGE.min).max(WEIGHT_RANGE.max),
  italic: z.boolean(),
  align: z.enum(['left', 'center', 'right']),
  lineHeight: positive,
  box: TextBoxSchema.nullable(),
  fill: RgbaSchema,
  stroke: StrokeSchema.nullable(),
};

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

export const TimelineSchema = z.strictObject({
  /** In playing order, looping forever. */
  frames: z.array(z.strictObject({ id: IdSchema, ms: z.number().int().positive() })).min(1),
});
export const AssetSchema = z.strictObject({
  mime: z.string().min(1),
  w: z.number().int().positive(),
  h: z.number().int().positive(),
  bytes: z.number().int().nonnegative(),
});
/** An editor colour: a colour, or null — « Aucune » (no paint: no inside, no outline). A plain colour is a paint too. */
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
