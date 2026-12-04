// The help's drawn examples of the layers (spec « Aide »: Mixer before and after, the four ways to combine), drawn in
// SVG by React — no picture; their colours from layers-help.css (tokens).
import { useId, type ReactNode } from 'react';

function Fig({ w = 96, h = 64, caption, children }: { w?: number; h?: number; caption: string; children: ReactNode }) {
  return (
    <figure className="draw-fig">
      <svg viewBox={`0 0 ${w} ${h}`} width={w} height={h} aria-hidden="true">
        {children}
      </svg>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

const circle = (cx: number, cy: number, r: number) =>
  `M${cx - r} ${cy} a${r} ${r} 0 1 0 ${2 * r} 0 a${r} ${r} 0 1 0 ${-2 * r} 0`;
const STAR = 'M88 12 L96 28 L106 30 L98 40 L100 50 L88 44 L76 50 L78 40 L70 30 L80 28 Z';
const POINTS = [
  [9, 32],
  [31, 17],
  [53, 32],
  [31, 47],
  [88, 12],
  [106, 30],
  [100, 50],
  [76, 50],
  [70, 30],
] as const;

/** Two layers mixed into one vector: one box, every point kept. */
export function MixExample() {
  return (
    <div className="draw-figs">
      <Fig w={120} caption="Avant : deux calques">
        <rect className="draw-fig-box" x={6} y={14} width={50} height={36} />
        <ellipse className="draw-fig-soft" cx={31} cy={32} rx={22} ry={15} />
        <rect className="draw-fig-box" x={66} y={8} width={44} height={44} />
        <path className="draw-fig-solid" d={STAR} />
      </Fig>
      <span className="draw-fig-arrow" aria-hidden="true">
        →
      </span>
      <Fig w={120} caption="Après : un vecteur, tous ses points">
        <rect className="draw-fig-box" x={6} y={8} width={104} height={44} />
        <ellipse className="draw-fig-soft" cx={31} cy={32} rx={22} ry={15} />
        <path className="draw-fig-solid" d={STAR} />
        {POINTS.map(([x, y]) => (
          <rect key={`${x}-${y}`} className="draw-fig-anchor" x={x - 3} y={y - 3} width={6} height={6} />
        ))}
      </Fig>
    </div>
  );
}

/** The four ways to combine two shapes (the left one below, the right one on top). */
export function CombineExamples() {
  const id = useId().replace(/:/g, '');
  const A = circle(36, 32, 20);
  const B = circle(60, 32, 20);
  return (
    <div className="draw-figs">
      <Fig caption="Unir">
        <path className="draw-fig-solid" d={`${A} ${B}`} fillRule="nonzero" />
      </Fig>
      <Fig caption="Soustraire : le haut retire au bas">
        <defs>
          <clipPath id={`${id}s`}>
            <path d={A} />
          </clipPath>
        </defs>
        <path className="draw-fig-solid" d={`${A} ${B}`} fillRule="evenodd" clipPath={`url(#${id}s)`} />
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
