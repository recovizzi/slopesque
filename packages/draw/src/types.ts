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
  FormatKeySchema,
  InkStrokeSchema,
  LAYER_KINDS,
  LayerSchema,
  MaskStrokeSchema,
  PaletteSchema,
  PathNodeSchema,
  PathSchema,
  PtSchema,
  RectSchema,
  ShapeKindSchema,
  STAMP_MODES,
  StampSchema,
  StrokeSchema,
  SubpathSchema,
  TimelineSchema,
  TransformSchema,
  ViewSchema,
} from './schema.js';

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
export type Layer = z.infer<typeof LayerSchema>;
export type LayerOf<K extends LayerKind> = Extract<Layer, { kind: K }>;
export type VectorLayer = LayerOf<'vector'>;
export type ShapeLayer = LayerOf<'shape'>;
export type TextLayer = LayerOf<'text'>;
export type InkLayer = LayerOf<'ink'>;
export type ImageLayer = LayerOf<'image'>;
export type FramesLayer = LayerOf<'frames'>;
export type ZoneLayer = LayerOf<'zone'>;
/** The fields every layer kind shares. */
export type LayerBase = Pick<
  Layer,
  'id' | 'name' | 'hidden' | 'locked' | 'opacity' | 't' | 'mask' | 'effects' | 'span'
>;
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
