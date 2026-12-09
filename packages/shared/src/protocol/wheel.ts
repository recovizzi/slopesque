// The Roulette (wheel): the wheel being built, the draw decided by the server, and the intents that run it.
import { Wheel } from '@slopesque/engines';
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
  startAngle: number;
}
/** The Roulette: the wheel being built (everyone sees it), the draw decided by the server. */
export interface WheelView {
  phase: 'writing' | 'spinning' | 'result';
  items: WheelItemView[];
  spin: SpinView | null;
  needle: number;
  /** The draw's number. */
  round: number;
}

export const wheelIntents = {
  'wheel:set-items': z.object({
    items: z.array(z.object({ label: z.string().max(40), weight: z.string().max(8) })).max(Wheel.MAX_ITEMS),
  }),
  'wheel:spin': z.object({}),
  'wheel:continue': z.object({}),
} as const;

export interface WheelResults {
  'wheel:set-items': null;
  'wheel:spin': null;
  'wheel:continue': null;
}
