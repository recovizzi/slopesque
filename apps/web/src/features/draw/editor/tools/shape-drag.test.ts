// The shape drawn by dragging: a box from the press (Maj: square; Alt: from the centre), a segment along the drag
// (Maj: by 15°), nothing for a click.
import { describe, expect, test } from 'vitest';
import { arrowHead, dragShape } from './shape-drag';

const free = { shift: false, alt: false };

describe('dragShape', () => {
  test('a box from the press to the pointer, whatever the direction', () => {
    expect(dragShape({ x: 100, y: 100 }, { x: 40, y: 160 }, 'rect', free, 4)).toEqual({
      w: 60,
      h: 60,
      x: 70,
      y: 130,
      rotation: 0,
    });
  });

  test('Maj makes a square, Alt draws from the centre', () => {
    expect(dragShape({ x: 0, y: 0 }, { x: 30, y: -10 }, 'ellipse', { shift: true, alt: false }, 4)).toMatchObject({
      w: 30,
      h: 30,
      x: 15,
      y: -15,
    });
    expect(dragShape({ x: 50, y: 50 }, { x: 60, y: 70 }, 'rect', { shift: false, alt: true }, 4)).toMatchObject({
      w: 20,
      h: 40,
      x: 50,
      y: 50,
    });
  });

  test('a line along the drag, its centre in the middle; Maj by 15°', () => {
    const l = dragShape({ x: 0, y: 0 }, { x: 100, y: 0 }, 'line', free, 4)!;
    expect(l).toMatchObject({ w: 100, h: 0, x: 50, y: 0, rotation: 0 });
    const s = dragShape({ x: 0, y: 0 }, { x: 100, y: 20 }, 'line', { shift: true, alt: false }, 4)!;
    expect(s.rotation).toBe(15);
  });

  test('an arrow’s head follows its outline', () => {
    expect(dragShape({ x: 0, y: 0 }, { x: 0, y: 80 }, 'arrow', free, 6)).toMatchObject({
      h: arrowHead(6),
      rotation: 90,
    });
    expect(arrowHead(1)).toBe(12);
  });

  test('a click draws nothing', () => {
    expect(dragShape({ x: 5, y: 5 }, { x: 6, y: 6 }, 'rect', free, 4)).toBeNull();
    expect(dragShape({ x: 5, y: 5 }, { x: 6, y: 5 }, 'arrow', free, 4)).toBeNull();
  });
});
