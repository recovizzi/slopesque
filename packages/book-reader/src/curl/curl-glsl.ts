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
  vec2 m = (uG + uT) * 0.5;
  float spine = max(-m.x * n.x - m.y * n.y, -m.x * n.x + (uSize.y - m.y) * n.y);
  float r = max(0.0, min(min(uR, d / MPH_PI), -2.0 * spine / MPH_PI));
  axis = vec4(n, m - n * MPH_PI * r * 0.5);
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
