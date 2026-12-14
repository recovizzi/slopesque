// The render preset of the 3D reader (spec § 15.1): the numbers of the camera, the book, the materials, the page
// curl, the lights and the post-processing. The book keeps the author's overrides (a part of it); a published or
// downloaded book carries the resolved whole.
import { z } from 'zod';
import { PositiveSchema, UnitSchema } from './common.js';

const nonNegative = z.number().min(0);
const degrees = z.number().min(-360).max(360);

export const RenderPresetSchema = z.strictObject({
  presetVersion: z.literal(1),
  camera: z.strictObject({
    fovDeg: PositiveSchema,
    tiltLandscapeDeg: degrees,
    tiltPortraitDeg: degrees,
    fill: UnitSchema,
    zoomMax: PositiveSchema,
  }),
  book: z.strictObject({
    overhangCm: nonNegative,
    boardThicknessCm: PositiveSchema,
    boardRadiusCm: nonNegative,
    sheetThicknessCm: PositiveSchema,
    minBlockCm: nonNegative,
  }),
  materials: z.strictObject({
    cover: z.strictObject({
      roughness: UnitSchema,
      clearcoat: UnitSchema,
      clearcoatRoughness: UnitSchema,
      grain: UnitSchema,
    }),
    paper: z.strictObject({ roughness: UnitSchema, backDarken: UnitSchema }),
    gutterShadow: UnitSchema,
  }),
  curl: z.strictObject({
    radiusRatio: PositiveSchema,
    liftRatio: nonNegative,
    segments: z.tuple([z.number().int().min(1), z.number().int().min(1)]),
    autoFlipMs: PositiveSchema,
    spring: z.strictObject({ stiffness: PositiveSchema, damping: PositiveSchema }),
    completeThreshold: UnitSchema,
    flickVelocity: nonNegative,
    hoverPeelRatio: nonNegative,
    maxConcurrent: z.number().int().min(1),
  }),
  lights: z.strictObject({
    envIntensity: nonNegative,
    key: z.strictObject({ intensity: nonNegative, azimuthDeg: degrees, elevationDeg: degrees }),
    rim: nonNegative,
  }),
  post: z.strictObject({
    bloom: z.strictObject({ intensity: nonNegative, threshold: UnitSchema, radius: nonNegative }),
    vignette: UnitSchema,
    grain: UnitSchema,
    toneMapping: z.enum(['None', 'Linear', 'Reinhard', 'Cineon', 'ACESFilmic', 'AgX', 'Neutral']),
    exposure: PositiveSchema,
    ao: z.boolean(),
  }),
  intro: z.strictObject({
    durationMs: nonNegative,
    turns: nonNegative,
    tiltStartDeg: degrees,
    landingBounce: nonNegative,
  }),
  quality: z.strictObject({
    default: z.enum(['low', 'medium', 'high']),
    mobileDefault: z.enum(['low', 'medium', 'high']),
    panelDefault: z.enum(['low', 'medium', 'high']),
    frameBudgetMs: PositiveSchema,
  }),
});
export type RenderPreset = z.infer<typeof RenderPresetSchema>;

/** The author's overrides: any of the preset's top-level groups, whole. */
export const RenderOverridesSchema = RenderPresetSchema.partial();
export type RenderOverrides = z.infer<typeof RenderOverridesSchema>;
