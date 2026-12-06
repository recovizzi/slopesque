// An evolution's length in seconds or frames: the rate of a delay, the frames of a length, a length switched (and
// clamped) from one unit to the other.
import { describe, expect, test } from 'vitest';
import { frameRate, framesIn, lengthFrames, switchLength } from './length.js';

describe('the rate', () => {
  test('the frequency chosen for the delays « Ajouter des images » adds; another delay, its own to a tenth', () => {
    expect([100, 70, 40].map(frameRate)).toEqual([10, 15, 25]);
    expect(frameRate(80)).toBe(12.5);
    expect(frameRate(30)).toBe(33.3);
    expect(frameRate(0)).toBe(0);
  });
});

describe('the length', () => {
  test('its frames are whole; seconds to two decimals', () => {
    expect(lengthFrames(2, 's', 10)).toBe(20);
    expect(lengthFrames(0.4, 's', 15)).toBe(6);
    expect(lengthFrames(7.4, 'frames', 10)).toBe(7);
    expect(framesIn(20, 's', 10)).toBe(2);
    expect(framesIn(1, 's', 15)).toBe(0.07);
    expect(framesIn(4, 'frames', 15)).toBe(4);
  });

  test('switched: 2 s ⇄ 20 frames at 10 per second; clamped within the limits', () => {
    const limits = { min: 2, max: 100 };
    expect(switchLength(2, 's', 'frames', 10, limits)).toBe(20);
    expect(switchLength(20, 'frames', 's', 10, limits)).toBe(2);
    expect(switchLength(4, 'frames', 's', 10, limits)).toBe(0.4);
    expect(switchLength(0.1, 's', 'frames', 10, limits)).toBe(2); // 1 frame: under the least
    expect(switchLength(30, 's', 'frames', 10, limits)).toBe(100);
    expect(switchLength(Number.NaN, 's', 'frames', 25, limits)).toBe(2);
    expect(switchLength(1, 's', 'frames', 15, limits)).toBe(15);
    expect(switchLength(15, 'frames', 's', 15, limits)).toBe(1);
  });
});
