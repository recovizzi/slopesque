// The rotation's direction and turns (add-draw-motion task 3.4; spec « Évolution : le sens de la rotation »): an
// explicit travel, never a shortest path; a gesture on a step adds its signed cumulative angle; 20 turns at most.
import { describe, expect, it } from 'vitest';
import { makeShape } from '../layers.js';
import { blank } from '../test-support.js';
import type { Motion, MotionKey, Spin } from '../types.js';
import { poseOf } from './pose.js';
import { angleAt, mod360, passageOf, passageTravel, rotationArc, travel, turnStep } from './rotation.js';

/** A motion whose steps are at these angles, each passage clockwise, no turn (as an evolution is born). */
function motion(angles: number[], spin: Spin = 'cw', turns = 0): Motion {
  const pose = poseOf(makeShape(blank(), { shape: 'rect', w: 10, h: 10, strokeWidth: 0 }, { x: 0, y: 0 }));
  const keys = angles.map((rotation, i): MotionKey => ({
    frame: `f${i}`,
    pose: { ...pose, t: { ...pose.t, rotation } },
    ease: 'linear',
    spin,
    turns,
  }));
  return { keys };
}
const angles = (m: Motion) => m.keys.map(k => k.pose.t.rotation);
const passage = (m: Motion, k: number) => ({
  spin: m.keys[k].spin,
  turns: m.keys[k].turns,
  travel: passageTravel(m.keys, k),
});

describe('a passage’s travel', () => {
  it('Un demi-tour: 0 → 180 turns right clockwise, left anticlockwise; 0 → −180 the same', () => {
    expect(travel(0, 180, 'cw', 0)).toBe(180);
    expect(travel(0, 180, 'ccw', 0)).toBe(-180);
    expect(travel(0, -180, 'cw', 0)).toBe(180);
    expect(travel(0, -180, 'ccw', 0)).toBe(-180);
  });

  it('De 350° à 10°: 20° clockwise, 340° anticlockwise, never anything else', () => {
    expect(travel(350, 10, 'cw', 0)).toBe(20);
    expect(travel(350, 10, 'ccw', 0)).toBe(-340);
  });

  it('De 10° à 350°: 340° clockwise, 20° anticlockwise', () => {
    expect(travel(10, 350, 'cw', 0)).toBe(340);
    expect(travel(10, 350, 'ccw', 0)).toBe(-20);
  });

  it('Une étape sur 0° et l’autre sur 360°: no rotation, then exactly one turn with one turn', () => {
    expect(travel(0, 360, 'cw', 0)).toBe(0);
    expect(travel(0, 360, 'ccw', 0)).toBe(-0);
    expect(travel(0, 360, 'cw', 1)).toBe(360);
    expect(travel(360, 0, 'cw', 0)).toBe(0);
    expect(travel(0, 359.9999999999, 'cw', 0)).toBe(0); // float noise is not a turn
  });

  it('Deux tours: 30 → 30 with two turns, ±720, and no turn means no rotation whatever the direction', () => {
    expect(travel(30, 30, 'cw', 2)).toBe(720);
    expect(travel(30, 30, 'ccw', 2)).toBe(-720);
    expect(travel(30, 390, 'ccw', 0)).toBe(-0);
    expect(angleAt(30, -720, 0.5)).toBe(-330);
    expect(mod360(angleAt(30, -720, 1))).toBe(30);
  });

  it('reads a direction and turns back from a travel, exactly', () => {
    expect(passageOf(450, 0, 90, 'ccw')).toEqual({ spin: 'cw', turns: 1 });
    expect(passageOf(-45, 0, 315, 'cw')).toEqual({ spin: 'ccw', turns: 0 });
    expect(passageOf(0, 30, 30, 'ccw')).toEqual({ spin: 'ccw', turns: 0 });
    expect(passageOf(-720, 30, 30, 'cw')).toEqual({ spin: 'ccw', turns: 2 });
    expect(passageOf(360 * 30, 0, 0, 'cw')).toEqual({ spin: 'cw', turns: 20 });
  });
});

describe('a rotation gesture on a step', () => {
  it('Tourner la Fin vers la gauche: a new evolution becomes anticlockwise, 0 turn', () => {
    const m = turnStep(motion([0, 0]), 1, -45);
    expect(angles(m)).toEqual([0, 315]);
    expect(passage(m, 0)).toEqual({ spin: 'ccw', turns: 0, travel: -45 });
    expect(rotationArc(m, 0)).toEqual({ from: 0, travel: -45, spin: 'ccw', turns: 0 });
    expect(rotationArc(m, 1)).toBeNull();
  });

  it('Plus d’un tour d’un geste: a turn and a quarter to the right is clockwise, 1 turn, the end 90° further', () => {
    const m = turnStep(motion([0, 0]), 1, 450);
    expect(angles(m)).toEqual([0, 90]);
    expect(passage(m, 0)).toEqual({ spin: 'cw', turns: 1, travel: 450 });
  });

  it('a small touch to the left of a clockwise quarter stays clockwise (60°, not −300°)', () => {
    const m = turnStep(motion([0, 90]), 1, -30);
    expect(angles(m)).toEqual([0, 60]);
    expect(passage(m, 0)).toEqual({ spin: 'cw', turns: 0, travel: 60 });
  });

  it('on the start, the passage leaving it travels the angle less', () => {
    const m = turnStep(motion([0, 90]), 0, 120);
    expect(angles(m)).toEqual([120, 90]);
    expect(passage(m, 0)).toEqual({ spin: 'ccw', turns: 0, travel: -30 });
  });

  it('on a middle step, both passages around it change, the others not', () => {
    const before = motion([0, 90, 180, 270]);
    const m = turnStep(before, 1, 400);
    expect(angles(m)).toEqual([0, 130, 180, 270]);
    expect(passage(m, 0)).toEqual({ spin: 'cw', turns: 1, travel: 490 });
    expect(passage(m, 1)).toEqual({ spin: 'ccw', turns: 0, travel: -310 });
    expect(m.keys[2]).toBe(before.keys[2]);
    expect(m.keys[3]).toBe(before.keys[3]);
  });

  it('stops at 20 turns, the angle kept where the gesture left it', () => {
    const m = turnStep(motion([0, 0]), 1, 360 * 25 + 30);
    expect(passage(m, 0)).toEqual({ spin: 'cw', turns: 20, travel: 7230 });
    expect(angles(m)).toEqual([0, 30]);
  });

  it('a whole turn adds a turn (the gesture’s cumulative angle, not the angle on the screen)', () => {
    const m = turnStep(motion([0, 90]), 1, 360);
    expect(angles(m)).toEqual([0, 90]);
    expect(passage(m, 0)).toEqual({ spin: 'cw', turns: 1, travel: 450 });
    expect(turnStep(m, 1, 0)).toBe(m);
  });
});
