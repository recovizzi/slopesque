// Small numeric helpers shared by the pure parts of the engine (no three.js here: the curl, the turns, the framing and
// the interaction run in Node for the tests).

export interface Vec2 {
  x: number;
  y: number;
}

export const v2 = (x: number, y: number): Vec2 => ({ x, y });
export const add = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x + b.x, y: a.y + b.y });
export const sub = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x - b.x, y: a.y - b.y });
export const scale = (a: Vec2, k: number): Vec2 => ({ x: a.x * k, y: a.y * k });
export const dot = (a: Vec2, b: Vec2): number => a.x * b.x + a.y * b.y;
export const len = (a: Vec2): number => Math.hypot(a.x, a.y);
export const dist = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.y - b.y);

export const clamp = (x: number, lo: number, hi: number): number => (x < lo ? lo : x > hi ? hi : x);
export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const smoothstep = (e0: number, e1: number, x: number): number => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

export const easeInOutCubic = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
export const easeOutCubic = (t: number): number => 1 - (1 - t) ** 3;
export const easeInOutSine = (t: number): number => -(Math.cos(Math.PI * t) - 1) / 2;

export const deg = (degrees: number): number => (degrees * Math.PI) / 180;

/** A quadratic Bézier point. */
export const bezier2 = (a: Vec2, c: Vec2, b: Vec2, t: number): Vec2 => {
  const u = 1 - t;
  return { x: u * u * a.x + 2 * u * t * c.x + t * t * b.x, y: u * u * a.y + 2 * u * t * c.y + t * t * b.y };
};

/** Critically damped smoothing toward `target` (Unity's SmoothDamp, Game Programming Gems 4): the value and its speed. */
export function smoothDamp(
  value: number,
  target: number,
  velocity: number,
  smoothMs: number,
  dtMs: number,
): { value: number; velocity: number } {
  const st = Math.max(1e-4, smoothMs / 1000);
  const dt = dtMs / 1000;
  const omega = 2 / st;
  const x = omega * dt;
  const exp = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  const change = value - target;
  const temp = (velocity + omega * change) * dt;
  const nextVelocity = (velocity - omega * temp) * exp;
  let next = target + (change + temp) * exp;
  // never overshoot
  if (target - value > 0 === next > target) return { value: target, velocity: 0 };
  if (Math.abs(next - target) < 1e-6) next = target;
  return { value: next, velocity: next === target ? 0 : nextVelocity };
}

/** A seeded random generator (mulberry32): the particles of the backgrounds and the generated textures. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
