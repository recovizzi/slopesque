// The equivalence of the curl's two copies (spec « Deux copies équivalentes de la courbure », T-030): the GLSL run on
// the GPU for a grid of points and many folds, written to a float target, read back and compared with `curl.ts`.
// The largest gap must stay under 1e-3 cm.
import type { WebGLRenderer } from 'three';
import { CURL_FUNCTIONS, CURL_UNIFORMS } from '../curl/curl-glsl.js';
import { curlFrame, curlParams, curlVertex, liftAngle } from '../curl/curl.js';
import { seeded } from '../math.js';
import { gpuRunner } from './gpu-run.js';

export interface CurlCheck {
  /** The largest gap between the GPU and the TypeScript, in cm, over every point of every fold tried. */
  maxError: number;
  points: number;
  folds: number;
  /** Where the largest gap is: the point at rest, the fold's parameters, both results. */
  worst: { at: [number, number]; fold: Record<string, number>; gpu: number[]; ts: number[] } | null;
}

export function curlEquivalence(renderer: WebGLRenderer, folds = 40, grid: [number, number] = [24, 8]): CurlCheck {
  const W = 21;
  const H = 25;
  const plane: number[] = [];
  for (let j = 0; j <= grid[1]; j++)
    for (let i = 0; i <= grid[0]; i++) plane.push((i / grid[0]) * W, (j / grid[1]) * H);
  const count = plane.length / 2;
  const uniforms = {
    uG: { value: [0, 0] },
    uT: { value: [0, 0] },
    uR: { value: 0 },
    uLiftTurn: { value: [1, 0] },
    uSide: { value: 1 },
    uSize: { value: [W, H] },
    uCurl: { value: 1 },
  };
  const gpu = gpuRunner(
    renderer,
    Array.from({ length: count }, (_, i) => [plane[2 * i]!, plane[2 * i + 1]!, 0, 0]).flat(),
    {
      head: `${CURL_UNIFORMS}\n${CURL_FUNCTIONS}`,
      body: 'vec3 normal;\n  vOut = vec4(mphCurl(aIn.xy, normal), 1.0);',
      uniforms,
    },
  );
  const rand = seeded(5);
  let maxError = 0;
  let worst: CurlCheck['worst'] = null;
  for (let f = 0; f < folds; f++) {
    const G = { x: W * (0.3 + 0.7 * rand()), y: H * rand() };
    const T = { x: W * (-1 + 2 * rand()), y: H * (-0.2 + 1.4 * rand()) };
    const side = f % 2 === 0 ? 1 : -1;
    const c = curlParams({
      G,
      T,
      W,
      H,
      radiusRatio: 0.12,
      liftRatio: 0.18,
      landing: 0.1,
      minRadius: 0.5,
      settling: f % 3 === 0,
      side,
    });
    uniforms.uG.value = [c.G.x, c.G.y];
    uniforms.uT.value = [c.T.x, c.T.y];
    uniforms.uR.value = c.R;
    const beta = liftAngle(c);
    uniforms.uLiftTurn.value = [Math.cos(beta), Math.sin(beta)];
    uniforms.uSide.value = side;
    const out = gpu.run();
    const frame = curlFrame(c);
    for (let i = 0; i < count; i++) {
      const v = curlVertex(plane[2 * i]!, plane[2 * i + 1]!, frame);
      const e = Math.hypot(out[4 * i]! - v.x, out[4 * i + 1]! - v.y, out[4 * i + 2]! - v.z);
      if (e > maxError) {
        maxError = e;
        worst = {
          at: [plane[2 * i]!, plane[2 * i + 1]!],
          fold: { Gx: c.G.x, Gy: c.G.y, Tx: c.T.x, Ty: c.T.y, R: c.R, lift: c.lift, p: c.p, side },
          gpu: [out[4 * i]!, out[4 * i + 1]!, out[4 * i + 2]!],
          ts: [v.x, v.y, v.z],
        };
      }
    }
  }
  gpu.dispose();
  return { maxError, points: count, folds, worst };
}
