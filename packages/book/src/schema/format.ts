// The book's format and the cover's geometry, in millimetres, in the page's frame (origin at the top left, x to the
// right, y downwards).
import { z } from 'zod';
import { PositiveSchema } from './common.js';

export const SHAPES = ['square', 'portrait', 'landscape'] as const;
export const ShapeSchema = z.enum(SHAPES);
export type BookShape = z.infer<typeof ShapeSchema>;

export const MARGIN_PROFILES = ['screen', 'print'] as const;
export const MarginProfileSchema = z.enum(MARGIN_PROFILES);
export type MarginProfile = z.infer<typeof MarginProfileSchema>;

export const FormatSchema = z.strictObject({
  shape: ShapeSchema,
  /** The finished size. */
  trimMm: z.strictObject({ w: PositiveSchema, h: PositiveSchema }),
  bleedMm: z.number().min(0),
  marginProfile: MarginProfileSchema,
  /** The safety margins the profile gives: on the outer side (top, bottom, fore-edge) and on the binding side. */
  safeMm: z.strictObject({ outer: z.number().min(0), inner: z.number().min(0) }),
});
export type BookFormat = z.infer<typeof FormatSchema>;

export const CoverGeometrySchema = z.strictObject({
  /** How far the board goes past the pages (top, bottom, fore-edge). */
  overhangMm: z.number().min(0),
  /** The wrap on the three free edges: the board's thickness and the folded zone. */
  wrapMm: z.number().min(0),
  /** The zone that folds, along the spine: nothing important there. */
  hingeMm: z.number().min(0),
  /** The board's thickness, as printed. */
  boardMm: PositiveSchema,
});
export type CoverGeometry = z.infer<typeof CoverGeometrySchema>;
