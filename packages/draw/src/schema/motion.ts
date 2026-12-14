// A layer's evolution (openspec add-draw-motion, design.md § 1, § 5): its steps — « Début », « Fin » and, after
// « Aller-retour », those between —, each on a frame of its layer's level, each holding the layer's WHOLE state of
// the fields that evolve (its `pose`, discriminated by the layer's kind like the layers), and the options of the
// passage that STARTS at it (the last step's are kept, unused). The frames between two steps are computed
// (anim/motion.ts, `layerAt`): nothing is stored frame by frame.
import { z } from 'zod';
import { IdSchema, PathSchema, positive, shapeFields, textFields, TransformSchema, unit } from './parts.js';

/** The eases, on the passage's first step: Douce (the default), Régulière, Accélère, Ralentit, Rebond, D'un coup. */
export const EASES = ['smooth', 'linear', 'in', 'out', 'back', 'hold'] as const;
/** The rotation's direction on the screen: horaire (Fabric's angle grows that way, y down), antihoraire. */
export const SPINS = ['cw', 'ccw'] as const;
/** How a text goes from one step to the next: Automatique (chosen from the two texts), Compteur, Machine à écrire,
 *  Fondu, Brouillage. */
export const TEXT_MODES = ['auto', 'count', 'type', 'fade', 'scramble'] as const;
/** Whole turns added to a passage's rotation, at most. */
export const MAX_TURNS = 20;
/** Steps of an evolution: at least two (Début, Fin), at most eight. */
const MIN_KEYS = 2;
export const MAX_KEYS = 8;

const poseBase = { t: TransformSchema, opacity: unit };

/** A layer's state at a step: its transform and opacity, and the fields of its kind that evolve — a shape's and a
 *  text's own fields (a text with the mode of the passage that starts there), a vector's paths, a zone's intensity;
 *  an ink, an image, an animated layer, a rich text and a composition evolve by their transform and opacity only. */
export const PoseSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('vector'), ...poseBase, items: z.array(PathSchema) }),
  z.strictObject({ kind: z.literal('shape'), ...poseBase, ...shapeFields }),
  z.strictObject({ kind: z.literal('text'), ...poseBase, ...textFields, mode: z.enum(TEXT_MODES) }),
  z.strictObject({ kind: z.literal('ink'), ...poseBase }),
  z.strictObject({ kind: z.literal('image'), ...poseBase }),
  z.strictObject({ kind: z.literal('frames'), ...poseBase }),
  z.strictObject({ kind: z.literal('zone'), ...poseBase, amount: positive }),
  z.strictObject({ kind: z.literal('rich'), ...poseBase }),
  z.strictObject({ kind: z.literal('comp'), ...poseBase }),
]);

/** A step: its frame (of its layer's level), its pose, and the passage that starts at it: its ease, its rotation's
 *  direction and its whole turns (design.md § 5.1: never a shortest path). */
export const KeySchema = z.strictObject({
  frame: IdSchema,
  pose: PoseSchema,
  ease: z.enum(EASES),
  spin: z.enum(SPINS),
  turns: z.number().int().min(0).max(MAX_TURNS),
});

/** The steps, in their timeline's order, on distinct frames (document.ts checks what the schema cannot). */
export const MotionSchema = z.strictObject({ keys: z.array(KeySchema).min(MIN_KEYS).max(MAX_KEYS) });
