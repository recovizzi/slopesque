import { describe, expect, it } from 'vitest';
import { DEFAULT_PRESET } from '../preset.js';
import { advanceArrival, arrivalPose, newArrival, skipArrival } from './arrival.js';
import {
  axisNear,
  fromFace,
  newRotation,
  onBackCover,
  releaseRotation,
  rotateBy,
  rotationIdle,
  SETTLE_MS,
  stepRotation,
  turnedAway,
  viewStep,
} from './rotation.js';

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

  const at = (yawDeg: number, pitchDeg = 0) =>
    releaseRotation(rotateBy(newRotation(), (400 * yawDeg) / 180, (400 * pitchDeg) / 180, rot), 0, 0);

  it('let go within 25° of a view on an axis, it settles squarely on it, untilted', () => {
    for (const [from, to] of [
      [20, 0],
      [-24, 0],
      [70, 90],
      [-110, -90],
      [160, 180],
      [-200, 180],
      [380, 0],
    ] as const) {
      const r = settle(at(from, 12));
      expect(fromFace(r.yaw), `${from}°`).toBeCloseTo(fromFace((to * Math.PI) / 180), 9);
      expect(r.pitch).toBe(0);
      expect(rotationIdle(r)).toBe(true);
    }
    expect(onBackCover(settle(at(165)))).toBe(true);
    expect(onBackCover(settle(at(95)))).toBe(false);
  });

  it('further than 25° from every axis, it stays as it is', () => {
    for (const yaw of [30, 45, 60, 130, -140]) {
      const r = settle(at(yaw));
      expect(r.yaw).toBeCloseTo((yaw * Math.PI) / 180, 9);
      expect(axisNear(r.yaw, rot.faceSnapDeg)).toBeNull();
    }
  });

  it('the settling is a short eased move; under « reduce motion », at once', () => {
    let r = stepRotation(at(160), 16, rot);
    expect(r.settle?.to).toBeCloseTo(Math.PI, 9);
    const yaws: number[] = [];
    for (let i = 0; i < SETTLE_MS / 16 + 1; i++) yaws.push((r = stepRotation(r, 16, rot)).yaw);
    expect(yaws.every((y, i) => i === 0 || y >= yaws[i - 1]! - 1e-12)).toBe(true);
    expect(rotationIdle(r)).toBe(true);
    const quick = stepRotation(stepRotation(at(160), 16, rot, true), 16, rot, true);
    expect(onBackCover(quick)).toBe(true);
  });

  it('thrown, it coasts and slows down', () => {
    const r = stepRotation(releaseRotation(newRotation(), 800, 0), 250, rot);
    expect(r.yaw).toBeGreaterThan(0);
    expect(r.spin!.yaw).toBeCloseTo(((800 * Math.PI) / 400) * 0.5);
  });

  it('without a spine (a soft cover): it settles on its cover or its back cover only, never on its edge', () => {
    const soft = (r: ReturnType<typeof at>) => {
      for (let i = 0; i < 200 && !rotationIdle(r); i++) r = stepRotation(r, 16, rot, false, false);
      return r;
    };
    expect(viewStep(false)).toBe(Math.PI);
    for (const [from, to] of [
      [20, 0],
      [160, 180],
      [-200, 180],
    ] as const)
      expect(fromFace(soft(at(from, 12)).yaw), `${from}°`).toBeCloseTo(fromFace((to * Math.PI) / 180), 9);
    for (const yaw of [70, 90, -110]) {
      const r = soft(at(yaw));
      expect(r.yaw, `${yaw}°`).toBeCloseTo((yaw * Math.PI) / 180, 9);
      expect(axisNear(r.yaw, rot.faceSnapDeg, viewStep(false))).toBeNull();
    }
    expect(onBackCover(soft(at(165)))).toBe(true);
  });
});
