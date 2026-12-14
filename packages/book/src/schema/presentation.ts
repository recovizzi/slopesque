// How the finished book is shown: the effect behind it and the reading options.
import { z } from 'zod';
import { HexColourSchema, UnitSchema } from './common.js';

export const INTENSITIES = ['subtle', 'normal'] as const;
const intensity = z.enum(INTENSITIES);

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
});
export type Presentation = z.infer<typeof PresentationSchema>;

export const DEFAULT_PRESENTATION: Presentation = {
  background: { kind: 'starry', density: 0.5, intensity: 'subtle' },
  startClosed: true,
  showNavButtons: true,
  showPageIndicator: true,
  textureQuality: 'standard',
};
