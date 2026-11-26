// The Roulette (wheel): the wheel being built, the draw decided by the server, and the intents that run it.
import { z } from 'zod';

export interface WheelItemView {
  label: string;
  weight: string;
}
export interface SpinView {
  items: WheelItemView[];
  shares: number[];
  angle: number;
  winner: number;
  at: number;
  from: number;
}
/** The Roulette: the wheel being built (everyone sees it), the draw decided by the server. */
export interface WheelView {
  phase: 'writing' | 'spinning' | 'result';
  items: WheelItemView[];
  spin: SpinView | null;
  needle: number;
  round: number;
} // round: the draw's number

export const wheelIntents = {
  'wheel:set': z.object({ items: z.array(z.object({ label: z.string().max(40), weight: z.string().max(8) })).max(12) }),
  'wheel:spin': z.object({}),
  'wheel:edit': z.object({}),
} as const;

export interface WheelResults {
  'wheel:set': null;
  'wheel:spin': null;
  'wheel:edit': null;
}
