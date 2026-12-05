// An ease's small curve (spec « Évolution : le bandeau et les étapes »: « chacun avec sa petite courbe »): the model's
// own Bézier (`EASE_CURVES`, the one the frames are computed with) drawn in a 16 × 14 box, the time to the right and
// the value up (« Rebond » going past its top), « D'un coup » a step. Stroked with the text's colour (motion.css).
import { EASE_CURVES, type Ease } from '@slopesque/draw';

const W = 16;
const H = 14;
/** The value 0 and 1 in the box: room above for « Rebond »'s overshoot. */
const LOW = 12;
const HIGH = 2;

const y = (v: number) => LOW - (LOW - HIGH) * v;

/** The curve's path data in the box. */
export function easePath(ease: Ease): string {
  if (ease === 'hold') return `M1 ${y(0)} H${W - 4} V${y(1)} H${W - 1}`;
  const [x1, y1, x2, y2] = EASE_CURVES[ease];
  const x = (t: number) => 1 + (W - 2) * t;
  return `M${x(0)} ${y(0)} C${x(x1)} ${y(y1)} ${x(x2)} ${y(y2)} ${x(1)} ${y(1)}`;
}

export function EaseCurve({ ease }: { ease: Ease }) {
  return (
    <svg className="draw-ease-curve" viewBox={`0 0 ${W} ${H}`} width={W} height={H} aria-hidden="true">
      <path d={easePath(ease)} />
    </svg>
  );
}
