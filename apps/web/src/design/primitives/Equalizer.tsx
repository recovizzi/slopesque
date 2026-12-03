// The sound's bars (openspec add-sound-player, ui-library « Barres du son »): three strokes that move while a sound
// plays (`on`), flat dots otherwise; grey when the sound is muted (`muted`); still under prefers-reduced-motion.
// Decorative (aria-hidden): what plays is said by its owner (the player's buttons, a source's line).
// Props: on, muted, className. CSS: equalizer.css; its custom property --eq-color (the bars while on: --accent).
import { cls } from '../cls';

export interface EqualizerProps {
  on: boolean;
  muted?: boolean;
  className?: string;
}

export function Equalizer({ on, muted = false, className }: EqualizerProps) {
  return (
    <span className={cls('equalizer', on && 'is-on', muted && 'is-muted', className)} aria-hidden="true">
      <i />
      <i />
      <i />
    </span>
  );
}
