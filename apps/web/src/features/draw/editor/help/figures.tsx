// The help's examples, drawn in SVG by React elements (no picture, no colour of their own): the three kinds of point,
// « Mixer » before and after, the four ways to combine shapes, the eraser and its mask, a GIF's range, a composition
// open (its breadcrumb). Their colours are the tokens, through the classes of help.css. The tools' and the sections'
// help bodies use them.
import { useId, type ReactNode } from 'react';

export function Fig({
  w = 96,
  h = 64,
  caption,
  children,
}: {
  w?: number;
  h?: number;
  caption: ReactNode;
  children: ReactNode;
}) {
  return (
    <figure className="draw-fig">
      <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true">
        {children}
      </svg>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

/** A point and its two handles (from its anchor to each end). */
function Point({ x, y, a, b }: { x: number; y: number; a: [number, number]; b: [number, number] }) {
  return (
    <>
      <line className="draw-fig-handle" x1={x} y1={y} x2={a[0]} y2={a[1]} />
      <line className="draw-fig-handle" x1={x} y1={y} x2={b[0]} y2={b[1]} />
      <circle className="draw-fig-knob" cx={a[0]} cy={a[1]} r={3} />
      <circle className="draw-fig-knob" cx={b[0]} cy={b[1]} r={3} />
      <rect className="draw-fig-anchor" x={x - 4} y={y - 4} width={8} height={8} />
    </>
  );
}

export function PointKinds() {
  return (
    <div className="draw-figs">
      <Fig caption="Angle : chaque poignée va de son côté">
        <path className="draw-fig-line" d="M8 54 Q 30 10 48 30 Q 62 8 88 50" />
        <Point x={48} y={30} a={[34, 12]} b={[64, 10]} />
      </Fig>
      <Fig caption="Lisse : alignées, longueurs libres">
        <path className="draw-fig-line" d="M8 54 C 20 20 30 30 48 30 C 70 30 78 18 88 50" />
        <Point x={48} y={30} a={[30, 30]} b={[78, 30]} />
      </Fig>
      <Fig caption="Symétrique : alignées, même longueur">
        <path className="draw-fig-line" d="M8 54 C 18 22 30 30 48 30 C 66 30 78 22 88 54" />
        <Point x={48} y={30} a={[28, 30]} b={[68, 30]} />
      </Fig>
    </div>
  );
}

const circle = (cx: number, cy: number, r: number) =>
  `M${cx - r} ${cy} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0`;

export function Combines() {
  const id = useId().replace(/:/g, '');
  const A = circle(36, 32, 20),
    B = circle(60, 32, 20);
  return (
    <div className="draw-figs">
      <Fig caption="Unir">
        <path className="draw-fig-edge" d={A} />
        <path className="draw-fig-edge" d={B} />
        <path className="draw-fig-fill" d={A} />
        <path className="draw-fig-fill" d={B} />
      </Fig>
      <Fig caption="Soustraire : le haut retire au bas">
        <defs>
          <mask id={`${id}s`}>
            <rect className="draw-mask-keep" width="96" height="64" />
            <path className="draw-mask-cut" d={B} />
          </mask>
        </defs>
        <path className="draw-fig-solid" d={A} mask={`url(#${id}s)`} />
        <path className="draw-fig-ghost" d={B} />
      </Fig>
      <Fig caption="Intersection">
        <defs>
          <clipPath id={`${id}i`}>
            <path d={A} />
          </clipPath>
        </defs>
        <path className="draw-fig-ghost" d={A} />
        <path className="draw-fig-ghost" d={B} />
        <path className="draw-fig-solid" d={B} clipPath={`url(#${id}i)`} />
      </Fig>
      <Fig caption="Exclure">
        <path className="draw-fig-solid" d={`${A} ${B}`} fillRule="evenodd" />
      </Fig>
    </div>
  );
}

export function MixExample() {
  return (
    <div className="draw-figs">
      <Fig w={120} caption="Avant : deux calques">
        <rect className="draw-fig-box" x={6} y={14} width={50} height={36} />
        <ellipse className="draw-fig-fill draw-fig-edge-on" cx={31} cy={32} rx={22} ry={15} />
        <rect className="draw-fig-box" x={66} y={8} width={44} height={44} />
        <path
          className="draw-fig-solid"
          d="M88 12 L96 28 L106 30 L98 40 L100 50 L88 44 L76 50 L78 40 L70 30 L80 28 Z"
        />
      </Fig>
      <span className="draw-fig-arrow" aria-hidden="true">
        →
      </span>
      <Fig w={120} caption="Après : un vecteur, tous ses points">
        <rect className="draw-fig-box" x={6} y={8} width={104} height={44} />
        <ellipse className="draw-fig-fill draw-fig-edge-on" cx={31} cy={32} rx={22} ry={15} />
        <path
          className="draw-fig-solid"
          d="M88 12 L96 28 L106 30 L98 40 L100 50 L88 44 L76 50 L78 40 L70 30 L80 28 Z"
        />
        {[
          [9, 32],
          [31, 17],
          [53, 32],
          [31, 47],
          [88, 12],
          [106, 30],
          [100, 50],
          [76, 50],
          [70, 30],
        ].map(([x, y]) => (
          <rect key={`${x}-${y}`} className="draw-fig-anchor" x={x - 3} y={y - 3} width={6} height={6} />
        ))}
      </Fig>
    </div>
  );
}

export function EraserExample() {
  const id = useId().replace(/:/g, '');
  const stroke = 'M4 30 C 20 10 34 40 52 18 S 80 8 92 22';
  return (
    <div className="draw-figs">
      <Fig caption="Effacer : un masque">
        <defs>
          <pattern id={`${id}c`} width="8" height="8" patternUnits="userSpaceOnUse">
            <rect className="draw-fig-check-a" width="8" height="8" />
            <rect className="draw-fig-check-b" width="4" height="4" />
            <rect className="draw-fig-check-b" x="4" y="4" width="4" height="4" />
          </pattern>
          <mask id={`${id}m`}>
            <rect className="draw-mask-keep" width="96" height="64" />
            <path className="draw-mask-cut-line" d={stroke} />
          </mask>
        </defs>
        <rect width="96" height="64" fill={`url(#${id}c)`} />
        <rect className="draw-fig-photo" width="96" height="64" mask={`url(#${id}m)`} />
      </Fig>
      <Fig caption="Restaurer : le trait s’efface du masque">
        <rect className="draw-fig-photo" width="96" height="64" />
        <path className="draw-fig-ghost-line" d={stroke} />
      </Fig>
    </div>
  );
}

export function RangeExample() {
  return (
    <div className="draw-figs">
      <Fig w={200} h={50} caption="Clic sur l’image 3, Maj + clic sur la 6 : la plage 3 → 6">
        {Array.from({ length: 8 }, (_, i) => (
          <g key={i}>
            <rect
              className={i >= 2 && i <= 5 ? 'draw-fig-frame is-on' : 'draw-fig-frame'}
              x={4 + i * 24}
              y={14}
              width={20}
              height={26}
            />
            <text className="draw-fig-num" x={14 + i * 24} y={31}>
              {i + 1}
            </text>
          </g>
        ))}
        <path className="draw-fig-key" d="M62 2 l5 5 -5 5 -5 -5 Z M134 2 l5 5 -5 5 -5 -5 Z" />
      </Fig>
    </div>
  );
}

/** A composition open: its breadcrumb « ‹ Projet › Étoile » and « ✓ Appliquer », over its board. */
export function LevelsExample() {
  return (
    <div className="draw-figs">
      <Fig w={200} h={74} caption="Dans « Étoile » : le fil d’Ariane remonte, « Appliquer » aussi (Échap)">
        <rect className="draw-fig-frame" x={2} y={2} width={196} height={22} rx={11} />
        <text className="draw-fig-num" x={44} y={17}>
          ‹ Projet › Étoile
        </text>
        <rect className="draw-fig-frame is-on" x={120} y={5} width={72} height={16} rx={8} />
        <text className="draw-fig-num" x={156} y={17}>
          ✓ Appliquer
        </text>
        <rect className="draw-fig-edge" x={40} y={32} width={120} height={40} rx={3} />
        <path className="draw-fig-solid" d="M100 38 l5 10 11 1 -8 7 3 11 -11 -6 -10 6 3 -11 -8 -7 11 -1 Z" />
      </Fig>
    </div>
  );
}
