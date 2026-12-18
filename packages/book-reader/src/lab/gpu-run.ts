// A GLSL function run on the GPU at many points, and its results read back: each point a pixel of a one-row float
// target, its inputs a `vec4` (`aIn`), its result the `vec4` the code writes in `vOut`. What the lab's equivalence
// checks compare with the TypeScript copy of the same function (spec « Deux copies équivalentes de la courbure »).
import {
  BufferGeometry,
  Float32BufferAttribute,
  FloatType,
  OrthographicCamera,
  Points,
  RGBAFormat,
  Scene,
  ShaderMaterial,
  WebGLRenderTarget,
  type IUniform,
  type WebGLRenderer,
} from 'three';

export interface GpuRun {
  /** The declarations the code needs: uniforms, functions. */
  head: string;
  /** The body of `main`: reads `aIn`, writes `vOut`. */
  body: string;
  uniforms: Record<string, IUniform>;
}

export interface GpuRunner {
  /** The code run on every point with the uniforms as they are now: four numbers per point. */
  run(): Float32Array;
  dispose(): void;
}

const FRAGMENT = /* glsl */ `
varying vec4 vOut;
void main() { gl_FragColor = vOut; }`;

/** A runner for `inputs` (four numbers per point). */
export function gpuRunner(renderer: WebGLRenderer, inputs: readonly number[], g: GpuRun): GpuRunner {
  const count = inputs.length / 4;
  const geometry = new BufferGeometry();
  geometry.setAttribute('aIn', new Float32BufferAttribute([...inputs], 4));
  geometry.setAttribute(
    'aIndex',
    new Float32BufferAttribute(
      Array.from({ length: count }, (_, i) => i),
      1,
    ),
  );
  geometry.setAttribute('position', new Float32BufferAttribute(new Float32Array(count * 3), 3));
  const vertexShader = /* glsl */ `
${g.head}
attribute vec4 aIn;
attribute float aIndex;
uniform float uCount;
varying vec4 vOut;
void main() {
  ${g.body}
  gl_Position = vec4((aIndex + 0.5) / uCount * 2.0 - 1.0, 0.0, 0.0, 1.0);
  gl_PointSize = 1.0;
}`;
  const material = new ShaderMaterial({
    vertexShader,
    fragmentShader: FRAGMENT,
    uniforms: { ...g.uniforms, uCount: { value: count } },
  });
  const points = new Points(geometry, material);
  points.frustumCulled = false;
  const scene = new Scene();
  scene.add(points);
  const camera = new OrthographicCamera();
  const target = new WebGLRenderTarget(count, 1, { type: FloatType, format: RGBAFormat });
  const out = new Float32Array(count * 4);
  return {
    run() {
      const before = renderer.getRenderTarget();
      renderer.setRenderTarget(target);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.readRenderTargetPixels(target, 0, 0, count, 1, out);
      renderer.setRenderTarget(before);
      return out;
    },
    dispose() {
      target.dispose();
      geometry.dispose();
      material.dispose();
    },
  };
}
