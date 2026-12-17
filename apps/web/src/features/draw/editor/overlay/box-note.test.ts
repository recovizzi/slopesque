// Where the note under a box goes (overlay/BoxNote.tsx `notePlace`): under the box, centred on it, as wide as the box
// but never narrower than a readable line (240 px) nor wider than the view, inside the view; above the box when there
// is no room under it, over it when there is none either; its tip pointing at the box's middle.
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
    expect(notePlace(corners(100, 100, 400, 200), ROOM)).toEqual({
      left: 100,
      top: 308,
      width: 400,
      tip: 200,
      side: 'below',
    });
  });

  test('a narrow box: a readable line, centred on it', () => {
    const at = notePlace(corners(300, 100, 60, 60), ROOM);
    expect(at.width).toBe(240);
    expect(at.left + at.width / 2).toBe(330);
  });

  test('its tip points at the box, kept off the note’s corners', () => {
    expect(notePlace(corners(0, 100, 20, 60), ROOM)).toMatchObject({ left: 8, tip: 14 });
    expect(notePlace(corners(300, 100, 60, 60), ROOM).tip).toBe(120);
  });

  test('kept inside the view: by the edge, never wider than it', () => {
    expect(notePlace(corners(0, 100, 60, 60), ROOM).left).toBe(8);
    expect(notePlace(corners(760, 100, 40, 60), ROOM).left).toBe(800 - 8 - 240);
    expect(notePlace(corners(10, 100, 60, 60), { ...ROOM, w: 200 })).toMatchObject({ left: 8, width: 184 });
  });

  test('no room under the box: above it; none above either: over it, inside the view', () => {
    expect(notePlace(corners(100, 400, 400, 180), ROOM)).toMatchObject({ top: 400 - 8 - 40, side: 'above' });
    expect(notePlace(corners(100, 20, 400, 570), ROOM)).toMatchObject({ top: 600 - 40 - 8, side: 'over' });
  });

  test('a turned box: under its lowest corner', () => {
    const turned = [
      { x: 200, y: 100 },
      { x: 300, y: 200 },
      { x: 200, y: 300 },
      { x: 100, y: 200 },
    ];
    expect(notePlace(turned, ROOM)).toEqual({ left: 80, top: 308, width: 240, tip: 120, side: 'below' });
  });
});
