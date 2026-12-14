import { describe, expect, it } from 'vitest';
import { DEFAULT_PRESET } from '../preset.js';
import { advanceArrival, arrivalPose, newArrival, skipArrival } from './arrival.js';
import { newRotation, releaseRotation, rotateBy, stepRotation, turnedAway } from './rotation.js';

const intro = DEFAULT_PRESET.intro;
const rot = DEFAULT_PRESET.rotation;

describe('the arrival', () => {
  it('comes down from above, one full turn, and lies flat in 3 s', () => {
    const start = arrivalPose(newArrival(false), intro, 40);
    expect(start.y).toBeGreaterThan(40);
    expect(Math.abs(start.yaw)).toBeCloseTo(2 * Math.PI);
    const end = arrivalPose(advanceArrival(newArrival(false), 3000), intro, 40);
    expect(end).toMatchObject({ done: true, yaw: -0, tilt: 0 });
    expect(Math.abs(end.y)).toBeLessThan(1e-9);
  });

  it('a click ends it in 300 ms', () => {
    const a = skipArrival(advanceArrival(newArrival(false), 500), intro);
    expect(arrivalPose(advanceArrival(a, 299), intro, 40).done).toBe(false);
    expect(arrivalPose(advanceArrival(a, 300), intro, 40).done).toBe(true);
  });

  it('under « reduce motion »: a fade of 400 ms, no fall, no turn', () => {
    const half = arrivalPose(advanceArrival(newArrival(true), 200), intro, 40);
    expect(half).toMatchObject({ y: 0, yaw: 0, tilt: 0 });
    expect(half.opacity).toBeCloseTo(0.5);
    expect(arrivalPose(advanceArrival(newArrival(true), 400), intro, 40).done).toBe(true);
  });
});

describe('the closed book turned by hand', () => {
  const settle = (r: ReturnType<typeof newRotation>) => {
    for (let i = 0; i < 400; i++) r = stepRotation(r, 16, rot);
    return r;
  };

  it('let go 20° from its face, it comes back', () => {
    const r = settle(releaseRotation(rotateBy(newRotation(), 400 * (20 / 180), 0, rot), 0, 0));
    expect(turnedAway(r)).toBe(false);
  });

  it('let go a quarter turn away, it stays (the spine shown); its tilt is held to 25°', () => {
    const r = settle(releaseRotation(rotateBy(newRotation(), 200, 0, rot), 0, 0));
    expect(r.yaw).toBeCloseTo(Math.PI / 2);
    expect(rotateBy(newRotation(), 0, 10_000, rot).pitch).toBeCloseTo((25 * Math.PI) / 180);
  });

  it('thrown, it coasts and slows down', () => {
    const r = stepRotation(releaseRotation(newRotation(), 800, 0), 250, rot);
    expect(r.yaw).toBeGreaterThan(0);
    expect(r.spin!.yaw).toBeCloseTo(((800 * Math.PI) / 400) * 0.5);
  });
});
