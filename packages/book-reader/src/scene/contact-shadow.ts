// The contact shadow on the ground (T-006: no full-screen shadow map): a soft rounded rectangle drawn under the
// book's footprint, darker where the book touches, fading out; it grows and darkens as the book lands (arrival).
import { Mesh, PlaneGeometry, ShaderMaterial } from 'three';

export interface ShadowShape {
  /** The footprint's center and half sizes on the ground (cm). */
  cx: number;
  cy: number;
  hw: number;
  hh: number;
  /** 0 → 1: absent → full. */
  strength: number;
  /** How far the shadow spreads (cm). */
  spread: number;
}

const VERTEX = /* glsl */ `
varying vec2 vPlane;
void main() {
  vec4 world = modelMatrix * vec4(position, 1.0);
  vPlane = world.xy;
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

const FRAGMENT = /* glsl */ `
uniform vec2 uCenter;
uniform vec2 uHalf;
uniform float uStrength;
uniform float uSpread;
uniform float uGlowPass;
varying vec2 vPlane;
void main() {
  vec2 q = abs(vPlane - uCenter) - uHalf + vec2(0.6);
  float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.6;
  // a tight dark core under the edges and a wide soft skirt
  float core = 1.0 - smoothstep(-0.4, 0.8, sd);
  float skirt = exp(-max(sd, 0.0) / uSpread);
  float a = uStrength * (0.32 * core + 0.38 * skirt);
  gl_FragColor = vec4(0.0, 0.0, 0.0, uGlowPass > 0.5 ? 0.0 : a);
}
`;

export function contactShadow(glow: { value: number }): Mesh<PlaneGeometry, ShaderMaterial> {
  const m = new ShaderMaterial({
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    uniforms: {
      uCenter: { value: [0, 0] },
      uHalf: { value: [10, 10] },
      uStrength: { value: 0 },
      uSpread: { value: 2 },
      uGlowPass: glow,
    },
    transparent: true,
    depthWrite: false,
  });
  const mesh = new Mesh(new PlaneGeometry(400, 400), m);
  mesh.position.z = -0.03;
  mesh.renderOrder = -1;
  return mesh;
}

export function shapeShadow(mesh: Mesh<PlaneGeometry, ShaderMaterial>, s: ShadowShape): void {
  const u = mesh.material.uniforms;
  u.uCenter!.value = [s.cx, s.cy];
  u.uHalf!.value = [s.hw, s.hh];
  u.uStrength!.value = s.strength;
  u.uSpread!.value = s.spread;
  mesh.visible = s.strength > 0.001;
}
