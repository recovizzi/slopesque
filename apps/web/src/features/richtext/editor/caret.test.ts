// The caret of a writing box brought back into the box (caret.ts): at the box's own size, scaled down to a page's zoom,
// turned a quarter, flipped; nothing for a flat box or an empty line.
import { describe, expect, test } from 'vitest';
import { caretInBox, type BoxFrame } from './caret';

/** A box of 600 × 400 of its own pixels, its top left corner at (100, 50) on the screen, `a` and `b` its axes there. */
const frame = (a: [number, number], b: [number, number]): BoxFrame => ({
  topLeft: { x: 100, y: 50 },
  topRight: { x: 100 + 600 * a[0], y: 50 + 600 * a[1] },
  bottomLeft: { x: 100 + 400 * b[0], y: 50 + 400 * b[1] },
  width: 600,
  height: 400,
});
const close = (got: object | null, want: object) => {
  expect(got).not.toBeNull();
  for (const [k, v] of Object.entries(want)) expect((got as Record<string, number>)[k]).toBeCloseTo(v as number, 6);
};

describe('caretInBox', () => {
  test('at its own size: where the browser says, 2 px wide', () => {
    close(caretInBox(frame([1, 0], [0, 1]), { left: 160, right: 160, top: 70, bottom: 90 }, 2), {
      left: 59,
      top: 20,
      width: 2,
      height: 20,
    });
  });

  test("at a page's zoom (0.12): back in the box's pixels, still 2 px wide on the screen", () => {
    const z = 0.12;
    close(caretInBox(frame([z, 0], [0, z]), { left: 112, right: 112, top: 56, bottom: 58.4 }, 2), {
      left: 100 - 1 / z,
      top: 50,
      width: 2 / z,
      height: 20,
    });
  });

  test('turned a quarter: its line across on the screen, upright in the box', () => {
    // the box's x axis goes down the screen, its y axis to the left
    const r = caretInBox(frame([0, 0.5], [-0.5, 0]), { left: 80, right: 90, top: 80, bottom: 80 }, 2);
    close(r, { left: 60 - 2, top: 30 - 10, width: 4, height: 20 });
  });

  test('flipped: mirrored back', () => {
    close(caretInBox(frame([-1, 0], [0, 1]), { left: 90, right: 90, top: 60, bottom: 70 }, 2), {
      left: 9,
      top: 10,
      width: 2,
      height: 10,
    });
  });

  test('nothing for a flat or empty box, or a line of no height', () => {
    expect(caretInBox(frame([0, 0], [0, 1]), { left: 1, right: 1, top: 1, bottom: 2 }, 2)).toBeNull();
    expect(caretInBox({ ...frame([1, 0], [0, 1]), width: 0 }, { left: 1, right: 1, top: 1, bottom: 2 }, 2)).toBeNull();
    expect(caretInBox(frame([1, 0], [0, 1]), { left: 1, right: 1, top: 2, bottom: 2 }, 2)).toBeNull();
  });
});
