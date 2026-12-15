// How the finished book is shown: the effect behind it, the reading options, and what a link to it says (F-136).
import { z } from 'zod';
import { HexColourSchema, UnitSchema } from './common.js';

export const INTENSITIES = ['subtle', 'normal'] as const;
const intensity = z.enum(INTENSITIES);

/** A link's description at most. */
export const DESCRIPTION_MAX = 300;

export const BackgroundSchema = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('solid'), color: HexColourSchema, intensity }),
  z.strictObject({ kind: z.literal('starry'), density: UnitSchema, intensity }),
  z.strictObject({ kind: z.literal('snow'), density: UnitSchema, intensity }),
]);
export type Background = z.infer<typeof BackgroundSchema>;

export const PresentationSchema = z.strictObject({
  background: BackgroundSchema,
  startClosed: z.boolean(),
  showNavButtons: z.boolean(),
  showPageIndicator: z.boolean(),
  textureQuality: z.enum(['standard', 'hd']),
  /** The page's description, shown by a message or a network that previews its link (empty: « Un livre de … »). */
  description: z.string().max(DESCRIPTION_MAX),
});
export type Presentation = z.infer<typeof PresentationSchema>;

export const DEFAULT_PRESENTATION: Presentation = {
  background: { kind: 'starry', density: 0.5, intensity: 'subtle' },
  startClosed: true,
  showNavButtons: true,
  showPageIndicator: true,
  textureQuality: 'standard',
  description: '',
};

/** The colours offered first behind the book on a plain background (`#rrggbb`): night, ink, paper, sky, forest. */
export const STAGE_SWATCHES = ['#1b2238', '#2a2a2e', '#f3ede2', '#dbe8f4', '#23443a'] as const;

/** A background of `kind`, its settings kept from `was` where they mean the same. */
export function backgroundOfKind(kind: Background['kind'], was: Background): Background {
  if (kind === was.kind) return was;
  if (kind === 'solid') return { kind, color: STAGE_SWATCHES[0], intensity: was.intensity };
  return { kind, density: was.kind === 'solid' ? 0.5 : was.density, intensity: was.intensity };
}
