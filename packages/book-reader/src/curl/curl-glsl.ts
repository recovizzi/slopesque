// The GLSL copy of `curl.ts` (D-04, T-030): the same steps, line for line, for the sheets' vertex shader (injected
// into `MeshStandardMaterial`, which keeps its lighting) and for the equivalence check of `?book-lab`, which renders
// this code into a float target and compares it with the TypeScript (1e-3 cm).
// Uniforms (T-033): uG, uT (already constrained), uR (radius in use), uLiftTurn (cosine and sine of the sheet's lift
// about the binding, `liftAngle` of curl.ts: a GPU's asin and sin are too coarse for 1e-3 cm on a whole page), uSide
// (1 right, -1 mirrored), uSize (W, H), uCurl (0: a sheet at rest, the curl skipped).

export const CURL_UNIFORMS = /* glsl */ `
uniform vec2 uG;
uniform vec2 uT;
uniform float uR;
uniform vec2 uLiftTurn;
uniform float uSide;
uniform vec2 uSize;
uniform float uCurl;
`;

export const CURL_FUNCTIONS = /* glsl */ `
const float MPH_PI = 3.141592653589793;
const float MPH_EPS = 1e-6;

float mphRollLength(float x) {
  return x < 0.1 ? x * x * x / 6.0 - x * x * x * x * x / 120.0 : x - sin(x);
}

float mphRollSlope(float x) {
  return x < 0.1 ? x * x / 2.0 - x * x * x * x / 24.0 : 1.0 - cos(x);
}

// x - sin x = q
float mphRollAngle(float q) {
  if (q <= 0.0) return 0.0;
  if (q >= MPH_PI) return MPH_PI;
  float x = min(pow(6.0 * q, 1.0 / 3.0), MPH_PI);
  for (int i = 0; i < 8; i++) x = clamp(x - (mphRollLength(x) - q) / max(mphRollSlope(x), 1e-6), 0.0, MPH_PI);
  return x;
}

float mphReach(float d, float r) {
  if (r < MPH_EPS || d >= MPH_PI * r) return (d + MPH_PI * r) * 0.5;
  return r * mphRollAngle(d / r);
}

float mphSpineRadius(float d, float room) {
  if (room <= d * 0.5) return 0.0;
  if (room <= d) return (2.0 * room - d) / MPH_PI;
  float c = 1.0 - d / room;
  float lo = 0.0;
  float hi = MPH_PI;
  for (int i = 0; i < 32; i++) {
    float mid = (lo + hi) * 0.5;
    if (sin(mid) / mid > c) lo = mid;
    else hi = mid;
  }
  return room / ((lo + hi) * 0.5);
}

// the fold: n (xy), a point of the axis (zw); its radius
void mphCurlFrame(out vec4 axis, out float radius, out bool straight) {
  vec2 g = uG - uT;
  float d = length(g);
  straight = d < MPH_EPS;
  if (straight) {
    axis = vec4(1.0, 0.0, 0.0, 0.0);
    radius = 0.0;
    return;
  }
  vec2 n = g / d;
  float room = min(dot(uG, n), dot(uG - vec2(0.0, uSize.y), n));
  float r = max(0.0, min(uR, mphSpineRadius(d, room)));
  axis = vec4(n, uG - n * mphReach(d, r));
  radius = r;
}

// a point of the sheet at rest, curled, and the front face's normal
vec3 mphCurl(vec2 p, out vec3 normal) {
  vec3 pos = vec3(p, 0.0);
  normal = vec3(0.0, 0.0, 1.0);
  if (uCurl < 0.5) {
    if (uSide < 0.0) {
      pos.x = -pos.x;
      normal = vec3(0.0, 0.0, -1.0);
    }
    return pos;
  }
  vec4 axis;
  float r;
  bool straight;
  mphCurlFrame(axis, r, straight);
  if (!straight) {
    vec2 n = axis.xy;
    float s = dot(p - axis.zw, n);
    if (s > 0.0) {
      if (r > MPH_EPS && s <= MPH_PI * r) {
        float a = s / r;
        float k = -s + r * sin(a);
        pos = vec3(p + n * k, r * (1.0 - cos(a)));
        normal = vec3(-n * sin(a), cos(a));
      } else {
        pos = vec3(p - n * (2.0 * s - MPH_PI * r), 2.0 * r);
        normal = vec3(0.0, 0.0, -1.0);
      }
    }
  }
  float cb = uLiftTurn.x;
  float sb = uLiftTurn.y;
  pos = vec3(pos.x * cb - pos.z * sb, pos.y, pos.x * sb + pos.z * cb);
  normal = vec3(normal.x * cb - normal.z * sb, normal.y, normal.x * sb + normal.z * cb);
  if (uSide < 0.0) {
    pos.x = -pos.x;
    normal = vec3(normal.x, -normal.y, -normal.z);
  }
  return pos;
}
`;
