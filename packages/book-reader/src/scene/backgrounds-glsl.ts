// The shaders of the three backgrounds (spec § 4.8, T-070…T-072): one full-screen quad (the plain colour and its
// drifting halos, the night's gradient, the frost) and one draw of points (the stars, the flakes), both in screen
// space behind the book (the book's depth hides them). In the glow pass the quad is black and the points shine.

export const BACKDROP_VERTEX = /* glsl */ `
varying vec2 vNdc;
void main() {
  vNdc = position.xy;
  gl_Position = vec4(position.xy, 0.99999, 1.0);
}
`;

export const BACKDROP_FRAGMENT = /* glsl */ `
uniform int uKind;
uniform vec3 uColor;
uniform float uTime;
uniform float uIntensity;
uniform float uAspect;
uniform int uHalos;
uniform float uHaloStrength;
uniform float uGlowPass;
varying vec2 vNdc;

float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x), u.y);
}

void main() {
  if (uGlowPass > 0.5) { gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0); return; }
  vec2 p = vec2(vNdc.x * uAspect, vNdc.y);
  float r = length(vNdc);
  vec3 c;
  if (uKind == 0) {
    c = uColor;
    // soft lights drifting slowly on the sides (periods of 20 to 40 s)
    for (int i = 0; i < 4; i++) {
      if (i >= uHalos) break;
      float fi = float(i);
      float side = mod(fi, 2.0) < 0.5 ? -1.0 : 1.0;
      float period = 20.0 + 6.5 * fi;
      vec2 at = vec2(side * (0.82 + 0.06 * sin(uTime * 6.2832 / period + fi)) * uAspect,
                     0.55 - 0.45 * fi + 0.25 * sin(uTime * 6.2832 / (period * 1.3) + 2.0 * fi));
      float g = exp(-dot(p - at, p - at) / 0.18);
      c += vec3(1.0, 0.98, 0.94) * g * uHaloStrength * uIntensity;
    }
    c *= 1.0 - 0.12 * r * r;
  } else if (uKind == 1) {
    // night blue, a little lighter low and in the middle
    vec3 top = vec3(0.012, 0.016, 0.055);
    vec3 low = vec3(0.035, 0.05, 0.14);
    c = mix(low, top, smoothstep(-1.0, 1.0, vNdc.y));
    c += vec3(0.02, 0.025, 0.06) * exp(-r * r * 1.6) * uIntensity;
    c *= 1.0 - 0.25 * r * r;
  } else {
    // frost: glacier blue to white, a light hoarfrost on the edges
    vec3 top = vec3(0.56, 0.72, 0.86);
    vec3 low = vec3(0.9, 0.94, 0.98);
    c = mix(low, top, smoothstep(-1.0, 1.0, vNdc.y));
    float edge = smoothstep(0.55, 1.25, r);
    float frost = noise(p * 9.0) * 0.6 + noise(p * 23.0) * 0.4;
    c = mix(c, vec3(0.97, 0.99, 1.0), edge * frost * 0.45 * uIntensity);
  }
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

export const PARTICLES_VERTEX = /* glsl */ `
attribute vec2 aAt;
attribute vec4 aLook;
uniform float uTime;
uniform float uPixels;
uniform int uKind;
uniform float uAspect;
varying float vBright;
varying float vCross;
varying float vBlue;
void main() {
  vec2 at = aAt;
  float size = aLook.x;
  vBright = 1.0;
  vCross = 0.0;
  vBlue = 0.0;
  if (uKind == 1) {
    // a star: its own slow twinkle
    vBright = 0.55 + 0.45 * sin(uTime * (0.35 + aLook.z * 0.9) + aLook.y * 6.2832);
    vCross = aLook.w;
  } else {
    // a flake: falls, drifts; its layer gives its speed and its size (parallax)
    float layer = aLook.w;
    float speed = 0.035 + 0.05 * layer;
    at.y = mod(aAt.y + 1.1 - uTime * speed, 2.2) - 1.1;
    at.x += sin(uTime * (0.3 + 0.4 * aLook.z) + aLook.y * 6.2832) * (0.015 + 0.02 * layer) / uAspect;
    vBright = 0.6 + 0.4 * layer;
    vBlue = aLook.z;
  }
  gl_Position = vec4(at, 0.9999, 1.0);
  gl_PointSize = size * uPixels * (vCross > 0.5 ? 3.0 : 1.0);
}
`;

export const PARTICLES_FRAGMENT = /* glsl */ `
uniform int uKind;
uniform float uIntensity;
uniform float uGlowPass;
varying float vBright;
varying float vCross;
varying float vBlue;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0;
  float d = length(q);
  float a;
  if (vCross > 0.5) {
    // a soft diffraction cross around a small core
    float core = exp(-d * d * 28.0);
    float cross = exp(-abs(q.x) * 30.0) * exp(-abs(q.y) * 3.0) + exp(-abs(q.y) * 30.0) * exp(-abs(q.x) * 3.0);
    a = core + cross * 0.45;
  } else {
    a = smoothstep(1.0, 0.0, d);
    a *= a;
  }
  if (a < 0.003) discard;
  vec3 c = uKind == 1 ? vec3(1.0, 0.96, 0.86) : mix(vec3(1.0), vec3(0.78, 0.88, 1.0), vBlue);
  float glow = uKind == 1 ? (vCross > 0.5 ? 2.4 : 1.3) : 1.15;
  float k = a * vBright * uIntensity;
  gl_FragColor = vec4(c * glow * k * (uGlowPass > 0.5 ? 1.2 : 1.0), k);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
