// A picture drawn by an object of the canvas (picture.ts): drawn centred at the object's size when it has pixels;
// an empty one (a canvas emptied, a bitmap closed) skipped, so one empty picture never breaks the canvas.
import { describe, expect, test, vi } from 'vitest';
import { drawPicture, empty } from './picture';

const bitmap = (width: number, height: number): ImageBitmap => ({ width, height, close: () => {} });

describe('a picture drawn by an object', () => {
  test('drawn centred at the object’s size', () => {
    const drawImage = vi.fn();
    const picture = bitmap(40, 20);
    drawPicture({ drawImage }, picture, 100, 50);
    expect(drawImage).toHaveBeenCalledWith(picture, -50, -25, 100, 50);
  });

  test('an empty picture (width or height 0) is skipped, nothing thrown', () => {
    const drawImage = vi.fn(() => {
      throw new Error('The image argument is an OffscreenCanvas element with a width or height of 0.');
    });
    expect(() => drawPicture({ drawImage }, bitmap(0, 0), 100, 50)).not.toThrow();
    expect(() => drawPicture({ drawImage }, bitmap(40, 0), 100, 50)).not.toThrow();
    expect(drawImage).not.toHaveBeenCalled();
    expect([empty(bitmap(0, 10)), empty(bitmap(10, 0)), empty(bitmap(10, 10))]).toEqual([true, true, false]);
  });
});
