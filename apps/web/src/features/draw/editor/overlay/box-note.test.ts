// Where the note under a box goes (overlay/BoxNote.tsx `notePlace`): under the box, centred on it, as wide as the box
// but never narrower than a readable line nor wider than the view, inside the view; above the box when there is no
// room under it, over it when there is none either.
import { describe, expect, test } from 'vitest';
import { notePlace } from './BoxNote';

const corners = (x: number, y: number, w: number, h: number) => [
  { x, y },
  { x: x + w, y },
  { x: x + w, y: y + h },
  { x, y: y + h },
];
const ROOM = { w: 800, h: 600, note: 40 };

describe('the note under a box', () => {
  test('a wide box: as wide as it, centred, just under it', () => {
    expect(notePlace(corners(100, 100, 400, 200), ROOM)).toEqual({ left: 100, top: 306, width: 400 });
  });

  test('a narrow box: a readable line, centred on it', () => {
    const at = notePlace(corners(300, 100, 60, 60), ROOM);
    expect(at.width).toBe(260);
    expect(at.left + at.width / 2).toBe(330);
  });

  test('kept inside the view: by the edge, never wider than it', () => {
    expect(notePlace(corners(0, 100, 60, 60), ROOM).left).toBe(8);
    expect(notePlace(corners(760, 100, 40, 60), ROOM).left).toBe(800 - 8 - 260);
    expect(notePlace(corners(10, 100, 60, 60), { ...ROOM, w: 200 })).toMatchObject({ left: 8, width: 184 });
  });

  test('no room under the box: above it; none above either: over it, inside the view', () => {
    expect(notePlace(corners(100, 400, 400, 180), ROOM).top).toBe(400 - 6 - 40);
    const tall = notePlace(corners(100, 20, 400, 570), ROOM);
    expect(tall.top).toBe(600 - 40 - 8);
  });

  test('a turned box: under its lowest corner', () => {
    const turned = [
      { x: 200, y: 100 },
      { x: 300, y: 200 },
      { x: 200, y: 300 },
      { x: 100, y: 200 },
    ];
    expect(notePlace(turned, ROOM)).toEqual({ left: 70, top: 306, width: 260 });
  });
});
