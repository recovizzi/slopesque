import { describe, expect, it } from 'vitest';
import { DEFAULT_PRESET } from '../preset.js';
import { dims, perfectDims, stapledDims } from '../test-support.js';
import { newRotation, releaseRotation, rotateBy, turnedAway } from '../motion/rotation.js';
import { Reading } from './reading.js';

const d = dims(6);
const run = (r: Reading, ms: number, aspect = 1.6) => {
  const events = [];
  for (let t = 0; t < ms; t += 16) events.push(...r.step(16, aspect));
  return events;
};

describe('a reading', () => {
  it('arrives, then opens on its first spread when the book starts open', () => {
    const r = new Reading(d, DEFAULT_PRESET, { start: 1, reduced: false });
    r.beginArrival();
    const events = run(r, 3000 + 1200);
    expect(events.map(e => e.type)).toContain('arrived');
    expect(r.flipper.left).toBe(1);
  });

  it('an address far in the book: the cover opens, then straight to its spread', () => {
    const r = new Reading(d, DEFAULT_PRESET, { start: 6, reduced: false });
    r.beginArrival();
    run(r, 3000 + 1500);
    expect(r.flipper.left).toBe(6);
  });

  it('a click on the closed book opens it; the camera follows the cover to the spread', () => {
    const r = new Reading(d, DEFAULT_PRESET, { start: 0, reduced: false });
    r.goTo(0);
    run(r, 50);
    const closedX = r.rig.frame!.cx;
    r.turn(1);
    run(r, 1500);
    expect(r.flipper.left).toBe(1);
    expect(r.rig.frame!.cx).toBeLessThan(closedX);
  });

  it('in portrait: the other page of the spread first (a pan), then a turn; the page not looked at is dimmed', () => {
    const r = new Reading(d, DEFAULT_PRESET, { start: 0, reduced: false });
    r.goTo(3);
    r.reframe(true);
    r.focus = 'left';
    run(r, 700, 0.6);
    expect(r.dim.right).toBeGreaterThan(0.3);
    r.turn(1);
    expect(r.focus).toBe('right');
    expect(r.flipper.turns).toHaveLength(0);
    run(r, 700, 0.6);
    r.turn(1);
    run(r, 1200, 0.6);
    expect(r.flipper.left).toBe(4);
    expect(r.focus).toBe('left');
  });

  it('under « reduce motion »: a short turn without an arc', () => {
    const r = new Reading(d, DEFAULT_PRESET, { start: 0, reduced: true });
    r.goTo(2);
    r.turn(1);
    run(r, 320);
    expect(r.flipper.left).toBe(3);
  });

  it('turned to its back cover and let go: closed on its back cover, facing the camera, opened at once by its edge', () => {
    const r = new Reading(d, DEFAULT_PRESET, { start: 0, reduced: false });
    r.goTo(0);
    run(r, 50);
    r.rotation = releaseRotation(rotateBy(r.rotation, 380, 0, DEFAULT_PRESET.rotation), 0, 0);
    run(r, 1000);
    expect(r.closed).toBe('back');
    expect(r.rotation).toEqual(newRotation());
    // the same picture: the camera already frames the book where it now lies
    expect(r.rig.frame!.cx).toBeCloseTo(r.goal(1.6).cx, 3);
    expect(r.moving(1.6)).toBe(false);
    expect(r.dragStart(-1, { x: d.boardW * 0.95, y: d.H / 2 })).toBe(true);
  });

  it('turned near its face and let go: it faces the camera, opened at once by its edge', () => {
    const r = new Reading(d, DEFAULT_PRESET, { start: 0, reduced: false });
    r.goTo(0);
    r.rotation = releaseRotation(rotateBy(r.rotation, -40, 20, DEFAULT_PRESET.rotation), 0, 0);
    run(r, 1000);
    expect(r.closed).toBe('front');
    expect(r.rotation).toEqual(newRotation());
    expect(r.dragStart(1, { x: d.boardW * 0.95, y: d.H / 2 })).toBe(true);
  });

  it('« reduce motion » turned on while reading: the settling is at once', () => {
    const r = new Reading(d, DEFAULT_PRESET, { start: 0, reduced: false });
    r.goTo(0);
    r.setPreset(DEFAULT_PRESET, true);
    r.rotation = releaseRotation(rotateBy(r.rotation, -40, 0, DEFAULT_PRESET.rotation), 0, 0);
    r.step(16, 1.6);
    r.step(16, 1.6);
    expect(r.rotation).toEqual(newRotation());
  });

  it('zoomed by the wheel up to ×3 at most, and back to ×1', () => {
    const r = new Reading(d, DEFAULT_PRESET, { start: 0, reduced: false });
    r.goTo(2);
    for (let i = 0; i < 20; i++) r.zoomBy(1.3, { x: 5, y: 3 }, 1.6);
    expect(r.zoom.zoom).toBe(3);
    r.zoomToggle(null, 1.6);
    expect(r.zoom.zoom).toBe(1);
    expect(r.moving(1.6)).toBe(true);
    run(r, 1500);
    expect(r.moving(1.6)).toBe(false);
  });
});

describe('a soft cover’s reading (« non relié »)', () => {
  const soft = stapledDims(6);
  const closed = () => {
    const r = new Reading(soft, DEFAULT_PRESET, { start: 0, reduced: false });
    r.goTo(0);
    run(r, 50);
    return r;
  };
  const letGo = (r: Reading, px: number) => {
    r.rotation = releaseRotation(rotateBy(r.rotation, px, 10, DEFAULT_PRESET.rotation), 0, 0);
    run(r, 1000);
  };

  it('turned to its edge and let go: no spine view to settle on, it stays turned; a click brings it back first', () => {
    const r = closed();
    letGo(r, 200);
    expect(r.rotation.yaw).toBeCloseTo(Math.PI / 2, 6);
    expect(turnedAway(r.rotation)).toBe(true);
    expect(r.moving(1.6)).toBe(false);
    r.turn(1);
    run(r, 300);
    expect(r.rotation.yaw).toBe(0);
    run(r, 1500);
    expect(r.flipper.left).toBe(1);
  });

  it('turned near its back cover and let go: closed on it, facing the camera, opened at once by its edge', () => {
    const r = closed();
    letGo(r, 370);
    expect(r.closed).toBe('back');
    expect(r.rotation).toEqual(newRotation());
    expect(r.rig.frame!.cx).toBeCloseTo(r.goal(1.6).cx, 3);
    expect(r.dragStart(-1, { x: soft.W * 0.95, y: soft.H / 2 })).toBe(true);
  });

  it('turned near its face and let go: it faces the camera, its cover taken at once by its edge', () => {
    const r = closed();
    letGo(r, -40);
    expect(r.closed).toBe('front');
    expect(r.rotation).toEqual(newRotation());
    expect(r.dragStart(1, { x: soft.W * 0.95, y: soft.H / 2 })).toBe(true);
  });
});

describe('a perfect bound book’s reading (« dos carré collé »)', () => {
  const glued = perfectDims(24);
  const letGo = (px: number) => {
    const r = new Reading(glued, DEFAULT_PRESET, { start: 0, reduced: false });
    r.goTo(0);
    run(r, 50);
    r.rotation = releaseRotation(rotateBy(r.rotation, px, 10, DEFAULT_PRESET.rotation), 0, 0);
    run(r, 1000);
    return r;
  };

  it('turned near its spine and let go: it settles on its spine’s view, untilted, as a hard cover does', () => {
    const r = letGo(160);
    expect(r.rotation.yaw).toBeCloseTo(Math.PI / 2, 9);
    expect(r.rotation.pitch).toBe(0);
    expect(r.moving(1.6)).toBe(false);
  });

  it('near its face or its back cover: it settles on them, opened at once by its edge', () => {
    expect(letGo(-40).rotation).toEqual(newRotation());
    const back = letGo(370);
    expect(back.closed).toBe('back');
    expect(back.dragStart(-1, { x: glued.W * 0.95, y: glued.H / 2 })).toBe(true);
  });
});
