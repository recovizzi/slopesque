// Mixing two colours of an evolution (openspec add-draw-motion, design.md § 5): in OKLab — no muddy middle as in sRGB
// (red → green does not go through a grey brown), no rainbow as in OKLCH —, the alpha linear apart, the colour
// PREMULTIPLIED while mixed (a transparent colour does not pull its hidden hue). « Aucune » (null) against a colour is
// that colour at alpha 0 (it fades in or out); null on both sides stays null; a missing outline is the other one at
// alpha 0 and width 0. The ends are exact (e = 0: the first value itself, e = 1: the second); past them (« Rebond »)
// the result is brought back into the gamut. Results are '#rrggbbaa'.
import { colourParts, formatColour } from './colour.js';
import type { Paint, Rgba, Stroke } from './types.js';

interface Lab {
  l: number;
  a: number;
  b: number;
}

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

/** sRGB channels (0–1) → OKLab (Björn Ottosson's matrices). */
export function toOklab(r: number, g: number, b: number): Lab {
  const [lr, lg, lb] = [toLinear(r), toLinear(g), toLinear(b)];
  const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
  const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
  const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
  return {
    l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  };
}

/** OKLab → sRGB channels (0–1), brought into the gamut. */
export function fromOklab({ l: L, a, b }: Lab): [number, number, number] {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    toGamma(clamp01(4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s)),
    toGamma(clamp01(-1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s)),
    toGamma(clamp01(-0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s)),
  ];
}

const labs = new Map<Rgba, Lab>();
/** A document colour in OKLab (remembered: an evolution mixes the same few colours on every frame). */
function labOf(c: Rgba): Lab {
  let lab = labs.get(c);
  if (!lab) {
    const { r, g, b } = colourParts(c);
    lab = toOklab(r / 255, g / 255, b / 255);
    if (labs.size > 4096) labs.clear();
    labs.set(c, lab);
  }
  return lab;
}

const lerp = (a: number, b: number, e: number) => a + (b - a) * e;

/** Two colours mixed at e (0: `a`, 1: `b`; beyond: extrapolated, then brought into the gamut). */
export function mixColour(a: Rgba, b: Rgba, e: number): Rgba {
  if (e === 0 || a === b) return a;
  if (e === 1) return b;
  const pa = colourParts(a).a;
  const pb = colourParts(b).a;
  const A = labOf(a);
  const B = labOf(b);
  const alpha = clamp01(lerp(pa, pb, e));
  // premultiplied: each colour weighs by its alpha; with no alpha at all, the plain mix (it shows nothing anyway)
  const wa = alpha > 1e-6 ? pa : 1;
  const wb = alpha > 1e-6 ? pb : 1;
  const k = alpha > 1e-6 ? alpha : 1;
  const mix = (x: number, y: number) => lerp(x * wa, y * wb, e) / k;
  const [r, g, bl] = fromOklab({ l: mix(A.l, B.l), a: mix(A.a, B.a), b: mix(A.b, B.b) });
  return formatColour({ r: r * 255, g: g * 255, b: bl * 255, a: alpha });
}

/** The colour with its alpha multiplied by k (0–1). */
export function scaleAlpha(c: Rgba, k: number): Rgba {
  if (k === 1) return c;
  const p = colourParts(c);
  return formatColour({ ...p, a: clamp01(p.a * k) });
}

/** Two paints mixed: « Aucune » against a colour is that colour at alpha 0 (a fade); null on both sides: null. */
export function mixPaint(a: Paint, b: Paint, e: number): Paint {
  if (e === 0 || a === b) return a;
  if (e === 1) return b;
  if (a === null && b === null) return null;
  return mixColour(a ?? scaleAlpha(b!, 0), b ?? scaleAlpha(a!, 0), e);
}

/** Two outlines mixed: colour (OKLab), width (never below 0), the join and the cap switching at the middle; a missing
 *  outline is the other one at alpha 0 and width 0; none on both sides: none. */
export function mixStroke(a: Stroke | null, b: Stroke | null, e: number): Stroke | null {
  if (e === 0 || a === b) return a;
  if (e === 1) return b;
  if (!a && !b) return null;
  const from = a ?? { ...b!, paint: scaleAlpha(b!.paint, 0), width: 0 };
  const to = b ?? { ...a!, paint: scaleAlpha(a!.paint, 0), width: 0 };
  const late = e >= 0.5 ? to : from;
  return {
    paint: mixColour(from.paint, to.paint, e),
    width: Math.max(0, lerp(from.width, to.width, e)),
    join: late.join,
    cap: late.cap,
  };
}
