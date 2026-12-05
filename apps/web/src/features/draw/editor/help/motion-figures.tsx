// The evolution's drawn examples (spec « Aide »: « la trajectoire d'une évolution et ses amortis, le sens de la
// rotation »): a square going from its Début to its Fin, one dot per frame, spaced by the ease (the model's own
// `easeAt`); the six eases' curves (motion/EaseCurve.tsx's path, larger); a turn each way and « 1 tour + 90° ». Same
// classes as figures.tsx (help.css), no colour of their own.
import { easeAt, type Ease } from '@slopesque/draw';
import { easePath } from '../motion/EaseCurve';
import { EASE_ORDER, EASE_WORDS } from '../motion/model';
import { Fig } from './figures';

/** The frames of the example: dots from Début (left) to Fin (right). */
const DOTS = 8;
const FROM = 18;
const TO = 150;

function Trajectory({ ease, caption }: { ease: Ease; caption: string }) {
  const at = (i: number) => FROM + (TO - FROM) * easeAt(ease, i / (DOTS - 1));
  return (
    <Fig w={170} h={56} caption={caption}>
      <rect className="draw-fig-ghost" x={FROM - 10} y={18} width={20} height={20} />
      <line className="draw-fig-handle" x1={FROM} y1={28} x2={TO} y2={28} />
      {Array.from({ length: DOTS }, (_, i) => (
        <circle key={i} className="draw-fig-key" cx={at(i)} cy={28} r={2.2} />
      ))}
      <rect className="draw-fig-solid" x={TO - 10} y={18} width={20} height={20} />
      <path className="draw-fig-key" d={`M${FROM} 4 l5 5 -5 5 -5 -5 Z M${TO} 4 l5 5 -5 5 -5 -5 Z`} />
      <text className="draw-fig-num" x={FROM} y={52}>
        Début
      </text>
      <text className="draw-fig-num" x={TO} y={52}>
        Fin
      </text>
    </Fig>
  );
}

export function TrajectoryExample() {
  return (
    <div className="draw-figs">
      <Trajectory ease="linear" caption="Régulière : des pas égaux, une image par point" />
      <Trajectory ease="out" caption="Ralentit : vite au départ, en douceur à l’arrivée" />
    </div>
  );
}

/** The six eases, each with its curve (the time to the right, the value up). */
export function EasesExample() {
  return (
    <div className="draw-figs">
      {EASE_ORDER.map(e => (
        <Fig key={e} w={60} h={42} caption={EASE_WORDS[e]}>
          <g transform="translate(6 0) scale(3)">
            <path className="draw-fig-line" d={easePath(e)} vectorEffect="non-scaling-stroke" />
          </g>
        </Fig>
      ))}
    </div>
  );
}

/** An arc around (48, 34) from the top, `sweep` degrees (> 0: clockwise), an arrow head at its end. */
function Turn({ sweep, caption }: { sweep: number; caption: string }) {
  const r = 18;
  const end = ((sweep % 360) - 90) * (Math.PI / 180);
  const x = 48 + r * Math.cos(end);
  const y = 34 + r * Math.sin(end);
  const big = Math.abs(sweep % 360) > 180 ? 1 : 0;
  const cw = sweep > 0 ? 1 : 0;
  const full = Math.abs(sweep) >= 360;
  const head = end + (cw ? Math.PI / 2 : -Math.PI / 2);
  const tip = (a: number, l: number) => `${x + l * Math.cos(head + a)} ${y + l * Math.sin(head + a)}`;
  return (
    <Fig caption={caption}>
      {full && <circle className="draw-fig-ghost" cx={48} cy={34} r={r + 6} />}
      <path className="draw-fig-ghost-line" d={`M48 ${34 - r} A${r} ${r} 0 ${big} ${cw} ${x} ${y}`} />
      <path className="draw-fig-key" d={`M${tip(0, 0)} L${tip(2.6, 7)} L${tip(-2.6, 7)} Z`} />
      <rect className="draw-fig-solid" x={42} y={28} width={12} height={12} transform={`rotate(${sweep} 48 34)`} />
    </Fig>
  );
}

export function SpinExample() {
  return (
    <div className="draw-figs">
      <Turn sweep={90} caption="Sens horaire : un quart de tour" />
      <Turn sweep={-90} caption="Sens antihoraire : le même angle, dans l’autre sens" />
      <Turn sweep={450} caption="Tours : 1 → « 1 tour + 90° »" />
    </div>
  );
}
