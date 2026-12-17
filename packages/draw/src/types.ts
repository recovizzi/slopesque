// The document's types, inferred from its schema (schema.ts): one name per part the editor and the app handle.
import type { z } from 'zod';
import type {
  AssetSchema,
  CellSchema,
  DocumentSchema,
  EFFECT_KINDS,
  EffectSchema,
  FrameSpanSchema,
  FontKeySchema,
  TextFontSchema,
  TextBoxSchema,
  FormatKeySchema,
  InkStrokeSchema,
  EASES,
  KeySchema,
  LAYER_KINDS,
  LeafLayerSchema,
  MaskStrokeSchema,
  MotionSchema,
  PaletteSchema,
  PathNodeSchema,
  PathSchema,
  PINS,
  PLAYBACKS,
  PoseSchema,
  PtSchema,
  RectSchema,
  RichDocSchema,
  RichMarkSchema,
  ShapeKindSchema,
  SPINS,
  STAMP_MODES,
  StampSchema,
  StrokeSchema,
  SubpathSchema,
  TEXT_MODES,
  TimelineSchema,
  TransformSchema,
  VALIGNS,
  ViewSchema,
} from './schema.js';
import type { Layer } from './schema.js';

export type { CompLayer, Layer } from './schema.js';

export type Id = string;
export type BlobId = string;
/** '#rrggbbaa', lowercase. */
export type Rgba = string;
/** A colour or null: « Aucune » (nothing painted). */
export type Paint = Rgba | null;
export type Pt = z.infer<typeof PtSchema>;
/** x, y: the top left corner. */
export type Rect = z.infer<typeof RectSchema>;
export type FormatKey = z.infer<typeof FormatKeySchema>;
export type FontKey = z.infer<typeof FontKeySchema>;
/** A bundled font's key, or `book:` and the name of a font its host brings. */
export type TextFont = z.infer<typeof TextFontSchema>;
export type TextBox = z.infer<typeof TextBoxSchema>;
export type Pin = (typeof PINS)[number];
export type VAlign = (typeof VALIGNS)[number];
/** A rich layer's text: a document of the rich text's « livre » dialect (schema/rich.ts). */
export type RichDoc = z.infer<typeof RichDocSchema>;
export type RichMark = z.infer<typeof RichMarkSchema>;
export type { RichNode } from './schema.js';
export type ShapeKind = z.infer<typeof ShapeKindSchema>;
export type LayerKind = (typeof LAYER_KINDS)[number];
export type EffectKind = (typeof EFFECT_KINDS)[number];
export type Transform = z.infer<typeof TransformSchema>;
export type MaskStroke = z.infer<typeof MaskStrokeSchema>;
export type Effect = z.infer<typeof EffectSchema>;
export type PathNode = z.infer<typeof PathNodeSchema>;
export type NodeKind = PathNode['kind'];
export type Stroke = z.infer<typeof StrokeSchema>;
export type Subpath = z.infer<typeof SubpathSchema>;
export type Path = z.infer<typeof PathSchema>;
export type InkStroke = z.infer<typeof InkStrokeSchema>;
export type Cell = z.infer<typeof CellSchema>;
/** A layer without layers of its own (every kind but `comp`). */
export type LeafLayer = z.infer<typeof LeafLayerSchema>;
export type LeafKind = LeafLayer['kind'];
export type LayerOf<K extends LayerKind> = Extract<Layer, { kind: K }>;
export type VectorLayer = LayerOf<'vector'>;
export type ShapeLayer = LayerOf<'shape'>;
export type TextLayer = LayerOf<'text'>;
export type InkLayer = LayerOf<'ink'>;
export type ImageLayer = LayerOf<'image'>;
export type FramesLayer = LayerOf<'frames'>;
export type ZoneLayer = LayerOf<'zone'>;
export type RichLayer = LayerOf<'rich'>;
/** The fields every layer kind shares. */
export type LayerBase = Pick<
  Layer,
  'id' | 'name' | 'hidden' | 'locked' | 'opacity' | 't' | 'mask' | 'effects' | 'span' | 'motion' | 'pin'
>;
export type Ease = (typeof EASES)[number];
export type Spin = (typeof SPINS)[number];
export type TextMode = (typeof TEXT_MODES)[number];
export type Playback = (typeof PLAYBACKS)[number];
/** A layer's state at a step of its evolution (the fields of its kind that evolve). */
export type Pose = z.infer<typeof PoseSchema>;
export type PoseOf<K extends LayerKind> = Extract<Pose, { kind: K }>;
/** A step of an evolution: its frame, its pose, the options of the passage that starts at it. */
export type MotionKey = z.infer<typeof KeySchema>;
export type Motion = z.infer<typeof MotionSchema>;
export type Timeline = z.infer<typeof TimelineSchema>;
export type Frame = Timeline['frames'][number];
export type FrameSpan = z.infer<typeof FrameSpanSchema>;
export type Stamp = z.infer<typeof StampSchema>;
export type StampMode = (typeof STAMP_MODES)[number];
export type Asset = z.infer<typeof AssetSchema>;
export type Palette = z.infer<typeof PaletteSchema>;
export type View = z.infer<typeof ViewSchema>;
export type DrawDocument = z.infer<typeof DocumentSchema>;
export type CanvasSpec = DrawDocument['canvas'];
