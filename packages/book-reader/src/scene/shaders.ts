// The shader pieces the book's materials share (spec § 4.3): the shadow of the turning page on the pages below (T-015),
// soft at every edge, the gutter's shadow (T-017), the glow pass (only what shines is drawn: the stars, the flakes; the
// book black) and the focus of portrait reading (the other page dimmed).
import type { IUniform } from 'three';

/** Uniforms shared by every material of the book (one object each: set once, every material sees it). */
export interface SharedUniforms {
  [name: string]: IUniform;
  /** 1 while the glow pass draws. */
  uGlowPass: IUniform<number>;
  /** The page that turns over the others: on, its fold in the book's plane (the turn's frame: x from the binding,
   *  y from the pages' bottom, mirrored when it turns back), its radius, progress and frame side. */
  uTurnOn: IUniform<number>;
  uTurnN: IUniform<[number, number]>;
  uTurnAxis: IUniform<[number, number]>;
  uTurnR: IUniform<number>;
  uTurnP: IUniform<number>;
  uTurnSide: IUniform<number>;
  uTurnW: IUniform<number>;
  uTurnShadow: IUniform<number>;
  /** The pages' height (to go from the plane's y, centered, to the pages' frame). */
  uPagesH: IUniform<number>;
  uGutter: IUniform<number>;
  /** The book shown (1) or not yet (0): a fade by dithering, for « reduce motion » (no transparency to sort). */
  uReveal: IUniform<number>;
}

export function sharedUniforms(): SharedUniforms {
  return {
    uGlowPass: { value: 0 },
    uTurnOn: { value: 0 },
    uTurnN: { value: [1, 0] },
    uTurnAxis: { value: [0, 0] },
    uTurnR: { value: 0 },
    uTurnP: { value: 0 },
    uTurnSide: { value: 1 },
    uTurnW: { value: 1 },
    uTurnShadow: { value: 0.35 },
    uPagesH: { value: 1 },
    uGutter: { value: 0.18 },
    uReveal: { value: 1 },
  };
}

export const SHARED_GLSL = /* glsl */ `
uniform float uGlowPass;
uniform float uTurnOn;
uniform vec2 uTurnN;
uniform vec2 uTurnAxis;
uniform float uTurnR;
uniform float uTurnP;
uniform float uTurnSide;
uniform float uTurnW;
uniform float uTurnShadow;
uniform float uPagesH;
uniform float uGutter;
uniform float uReveal;

float mphHash(vec2 p) {
  return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}

// the shadow the turning page casts on a page at rest at the plane's point q (x from the binding, y centered)
float mphTurnShadow(vec2 q) {
  if (uTurnOn < 0.5) return 0.0;
  vec2 f = vec2(q.x * uTurnSide, q.y + uPagesH * 0.5);
  float lift = smoothstep(0.0, 0.12, uTurnP) * (1.0 - smoothstep(0.88, 1.0, uTurnP));
  float s = dot(f - uTurnAxis, uTurnN);
  if (f.x >= 0.0) {
    // the page it leaves: the curl hangs over the fold, its shadow fades away from it
    float reach = uTurnR + 2.0 + 4.0 * lift;
    return uTurnShadow * lift * (1.0 - smoothstep(-0.2, reach, s)) * smoothstep(-1.2, -0.2, s);
  }
  // the page it reaches: past the edge of the flipped part (the sheet mirrored across s = πR/2)
  vec2 m = f - uTurnN * (2.0 * s - 3.141592653589793 * uTurnR);
  float out_ = m.x - uTurnW;
  return uTurnShadow * lift * 0.8 * (1.0 - smoothstep(0.0, 2.5 + 3.0 * lift, out_)) * smoothstep(-0.8, 0.0, out_);
}

// the gutter's shadow: darker near the binding (x in cm from it)
float mphGutter(float x) {
  return 1.0 - uGutter * exp(-abs(x) / 0.9);
}
`;

/** At the top of a book's fragment shader: the pixels not yet revealed are dropped. */
export const REVEAL_GLSL = /* glsl */ `
if (uReveal < 1.0 && mphHash(gl_FragCoord.xy) >= uReveal) discard;
`;
