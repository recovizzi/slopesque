// What the engines' tests share (not built: tsconfig.build.json): a seeded random source, so that the deals (the
// packs shuffled with crypto.getRandomValues), the robots' names and the robots' choices (Math.random, or the `rng`
// they are given) are the same at each run — a failure seen once is seen again.
import { vi } from 'vitest';

/** A seeded generator (mulberry32), in [0, 1). */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Math.random and crypto.getRandomValues from one seeded generator (vi.restoreAllMocks() gives them back). */
export function seeded(seed: number) {
  const rng = mulberry32(seed);
  vi.spyOn(Math, 'random').mockImplementation(rng);
  vi.spyOn(crypto, 'getRandomValues').mockImplementation(a => {
    if (a instanceof Uint32Array) for (let i = 0; i < a.length; i++) a[i] = Math.floor(rng() * 2 ** 32);
    return a;
  });
  return rng;
}

/** A random source that counts how often it was drawn. */
export function counted(rng: () => number) {
  const c = Object.assign(() => (c.draws++, rng()), { draws: 0 });
  return c;
}
