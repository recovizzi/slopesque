// The render preset of the 3D reader (spec § 15.1): every number of the engine — camera, book, materials, a soft
// cover's leaves, a stapled book's staples, a perfect bound book's block, page curl, lights, post-processing, arrival, rotation of the closed book,
// backgrounds, quality. The default lives in the reader's package (`@slopesque/book-reader/presets/default.json`);
// the book keeps the author's overrides (a part of it); a published or downloaded book carries the resolved whole.
import { z } from 'zod';
import { HexColourSchema, PositiveSchema, UnitSchema } from './common.js';

const nonNegative = z.number().min(0);
const degrees = z.number().min(-360).max(360);
const count = z.number().int().min(0);
/** A range of counts, `[min, max]`: the density 0 → 1 of a background picks in it. */
const countRange = z.tuple([count, count]);

/** A soft cover's surface: its roughness, its clear coat's (the sheen) and its paper's grain (a normal map's depth). */
const SoftFinishSchema = z.strictObject({
  roughness: UnitSchema,
  clearcoat: UnitSchema,
  clearcoatRoughness: UnitSchema,
  grain: UnitSchema,
});

/** A soft cover's leaves (« non relié »): their thickness and stiffness (their curl's radius, times a page's), their
 *  two finishes — « impression » (a light print sheen), « papier » (matte, the pages' grain). */
const SoftCoverSchema = z.strictObject({
  thicknessCm: PositiveSchema,
  stiffness: z.number().min(1),
  print: SoftFinishSchema,
  paper: SoftFinishSchema,
});
export type SoftCoverPreset = z.infer<typeof SoftCoverSchema>;

/** The soft cover's values for a preset saved before them (the reader's default preset says the same). */
export const SOFT_COVER: SoftCoverPreset = {
  thicknessCm: 0.03,
  stiffness: 1.6,
  print: { roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.3, grain: 0.02 },
  paper: { roughness: 0.92, clearcoat: 0, clearcoatRoughness: 0.5, grain: 0.06 },
};

/** The staples of a stapled book (« non relié »), at its fold: how many, the outer ones' distance from the head and the
 *  foot (a part of the height; the others spread evenly between), the crown's length and the wire's thickness, the
 *  metal's colour, roughness and shine (its reflection of the room, times the scene's), the shadow they cast on the
 *  paper. */
const StaplesSchema = z.strictObject({
  count: z.number().int().min(0).max(6),
  inset: z.number().min(0).max(0.5),
  lengthCm: PositiveSchema,
  wireCm: PositiveSchema,
  color: HexColourSchema,
  roughness: UnitSchema,
  shine: z.number().min(0),
  shadow: UnitSchema,
});
export type StaplesPreset = z.infer<typeof StaplesSchema>;

/** The staples' values for a preset saved before them (the reader's default preset says the same). */
export const STAPLES: StaplesPreset = {
  count: 2,
  inset: 0.25,
  lengthCm: 1.2,
  wireCm: 0.07,
  color: '#c5c9cf',
  roughness: 0.3,
  shine: 2,
  shadow: 0.5,
};

/** A perfect bound book's block, glued at its spine: its pages open less flat than a stapled book's — they rise near
 *  the gutter (`riseCm` at most) and settle `reachCm` from it. */
const PerfectBoundSchema = z.strictObject({
  riseCm: z.number().min(0),
  reachCm: PositiveSchema,
});
export type PerfectBoundPreset = z.infer<typeof PerfectBoundSchema>;

/** The perfect bound block's values for a preset saved before them (the reader's default preset says the same). */
export const PERFECT_BOUND: PerfectBoundPreset = { riseCm: 0.12, reachCm: 1.4 };

export const RenderPresetSchema = z.strictObject({
  presetVersion: z.literal(1),
  camera: z.strictObject({
    fovDeg: PositiveSchema,
    tiltLandscapeDeg: degrees,
    tiltPortraitDeg: degrees,
    fill: UnitSchema,
    zoomMax: PositiveSchema,
    /** The smoothing of a zoom, of a new framing (resize, open, close), of the portrait pan and its pull-back. */
    zoomMs: PositiveSchema,
    reframeMs: PositiveSchema,
    portraitPanMs: PositiveSchema,
    portraitPullback: UnitSchema,
  }),
  book: z.strictObject({
    overhangCm: nonNegative,
    boardThicknessCm: PositiveSchema,
    boardRadiusCm: nonNegative,
    sheetThicknessCm: PositiveSchema,
    minBlockCm: nonNegative,
    /** The groove along the spine on the boards, the room between the boards and the block, the blocks' settling. */
    hingeCm: nonNegative,
    spineGapCm: nonNegative,
    blockSettleMs: PositiveSchema,
    /** How far from the binding the top pages of an open book reach their block's height: the higher block's top
     *  page dips into the gutter to meet the other at the binding. Default for the books saved before it. */
    gutterCm: PositiveSchema.default(1.5),
  }),
  materials: z.strictObject({
    cover: z.strictObject({
      roughness: UnitSchema,
      clearcoat: UnitSchema,
      clearcoatRoughness: UnitSchema,
      grain: UnitSchema,
    }),
    paper: z.strictObject({ roughness: UnitSchema, backDarken: UnitSchema }),
    /** The endpapers and the edges of the paper and of the boards. */
    edges: z.strictObject({ roughness: UnitSchema }),
    /** Shadows drawn by the pages' shader: the gutter, the turning page on the one below, the hollow of the curl. */
    gutterShadow: UnitSchema,
    turnShadow: UnitSchema,
    curlShadow: UnitSchema,
  }),
  softCover: SoftCoverSchema.default(() => structuredClone(SOFT_COVER)),
  staples: StaplesSchema.default(() => structuredClone(STAPLES)),
  perfectBound: PerfectBoundSchema.default(() => structuredClone(PERFECT_BOUND)),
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
    /** Where a click or a key takes the page: the middle of its edge, or its top corner. */
    autoGrab: z.enum(['edge', 'corner']),
    /** The corner that lifts under the mouse (a part of the page) and how fast. */
    hoverZone: UnitSchema,
    hoverMs: PositiveSchema,
    /** The last part of a turn where the curl flattens, for a clean landing. */
    landing: UnitSchema,
    /** A page held: the smoothing of its follow of the hand (ms), the hand's pull before it moves (a part of the
     *  page's width), the outer part of the page a hand can take. Defaults for the books saved before them. */
    followMs: nonNegative.default(70),
    deadZone: UnitSchema.default(0.04),
    grabZone: UnitSchema.default(0.5),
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
    /** Where it starts, in heights of the view above; how fast a click ends it; the fade under « reduce motion ». */
    startOffsetScreens: nonNegative,
    skipMs: PositiveSchema,
    fadeMs: PositiveSchema,
  }),
  /** The closed book turned by hand; let go within `faceSnapDeg` of a view on an axis (its cover, its spine, its back
   *  cover; a soft cover has no spine's view), it settles on that view. */
  rotation: z.strictObject({
    maxTiltDeg: degrees,
    inertiaHalfLifeMs: PositiveSchema,
    faceSnapDeg: degrees,
  }),
  backgrounds: z.strictObject({
    halos: count,
    haloStrength: UnitSchema,
    stars: countRange,
    flakes: countRange,
    /** The frame rate of an animated background when nothing else moves. */
    idleFps: PositiveSchema,
  }),
  quality: z.strictObject({
    default: z.enum(['low', 'medium', 'high']),
    mobileDefault: z.enum(['low', 'medium', 'high']),
    panelDefault: z.enum(['low', 'medium', 'high']),
    frameBudgetMs: PositiveSchema,
  }),
});
export type RenderPreset = z.infer<typeof RenderPresetSchema>;

/** The author's overrides: any of the preset's top-level groups, whole (a group they lack stays the base's: no
 *  default put in its place). */
export const RenderOverridesSchema = RenderPresetSchema.partial().extend({
  softCover: SoftCoverSchema.optional(),
  staples: StaplesSchema.optional(),
  perfectBound: PerfectBoundSchema.optional(),
});
export type RenderOverrides = z.infer<typeof RenderOverridesSchema>;

/** The preset a book is shown with: `base` (the reader's default), its groups replaced by the overrides' ones. */
export function resolvePreset(base: RenderPreset, overrides: RenderOverrides | null): RenderPreset {
  return { ...structuredClone(base), ...(overrides ? structuredClone(overrides) : {}) };
}
