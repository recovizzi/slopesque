// Pinceau: the strokes go into the chosen ink layer (a new one above the chosen layer when it is not one; Maj: a new
// one), in the primary colour at the brush's opacity; Alt picks a colour; « Traits » chooses, moves, recolours and
// deletes one stroke (ink-pick.ts).
import { FULL_PROFILE, colourParts, inkColour, type DrawDocument, type InkLayer } from '@slopesque/draw';
import { describe, expect, test } from 'vitest';
import { runCommand } from '../commands';
import { pickColour } from '../overlay/colour-ops';
import { blank, withRects } from '../test/docs';
import { bench } from '../test/tools';
import { brushTarget, brushTool } from './brush';
import { chosenStroke, strokeAt, strokeMarks } from './ink-pick';

const line = (y: number, x0 = 100, x1 = 200) => [
  { x: x0, y },
  { x: (x0 + x1) / 2, y: y + 5 },
  { x: x1, y },
];
const inks = (doc: DrawDocument) => doc.layers.filter((l): l is InkLayer => l.kind === 'ink');

describe('the brush', () => {
  test('ten strokes go into « Encre 1 », one layer; with Maj the eleventh makes « Encre 2 »', () => {
    const b = bench(brushTool, blank());
    for (let i = 0; i < 10; i++) b.drag(line(50 + 20 * i));
    expect(inks(b.doc()).map(l => [l.name, l.strokes.length])).toEqual([['Encre 1', 10]]);
    expect(b.doc().layers).toHaveLength(1);
    b.drag(line(400), { shift: true });
    expect(inks(b.doc()).map(l => [l.name, l.strokes.length])).toEqual([
      ['Encre 1', 10],
      ['Encre 2', 1],
    ]);
    expect(b.store.getState().selection).toEqual([inks(b.doc())[1].id]);
  });

  test('a stroke on a chosen shape makes an ink layer just above it, and each stroke is one step', () => {
    const b = bench(brushTool, withRects(3));
    const [a, mid] = b.doc().layers;
    b.store.getState().select([a.id]);
    b.drag(line(300));
    expect(b.doc().layers.map(l => l.kind)).toEqual(['shape', 'ink', 'shape', 'shape']);
    b.drag(line(320));
    expect(inks(b.doc())[0].strokes).toHaveLength(2);
    b.store.getState().undo();
    expect(inks(b.doc())[0].strokes).toHaveLength(1);
    expect(b.doc().layers[2].id).toBe(mid.id);
  });

  test('the primary colour at the brush’s opacity, its size and smoothing', () => {
    const b = bench(brushTool, blank());
    b.store.getState().setOptions('brush', { size: 30, opacity: 50, smoothing: 20 });
    b.drag(line(100));
    const s = inks(b.doc())[0].strokes[0];
    expect(colourParts(s.colour).a).toBeCloseTo(colourParts(inkColour(b.doc().palette, 'primary')).a * 0.5, 2);
    expect(s.size).toBeCloseTo(30);
    expect(s.smoothing).toBeCloseTo(0.2);
  });

  test('the stroke shows as it is drawn, and the preview goes at the release', () => {
    const b = bench(brushTool, blank());
    b.drag(line(100));
    const shown = b.engine.previews.filter(p => p?.layers?.length);
    expect(shown.length).toBeGreaterThan(1);
    expect(shown.at(-1)?.layers?.[0].kind).toBe('ink');
    expect(b.engine.previews.at(-1)).toBeNull();
  });

  test('past the layers’ limit, nothing is drawn and the notice says it', () => {
    const b = bench(brushTool, withRects(FULL_PROFILE.limits.layers));
    b.drag(line(300));
    expect(inks(b.doc())).toHaveLength(0);
    expect(b.store.getState().notice).toMatchObject({ refusal: { kind: 'layers' }, adding: 'ink' });
  });

  test('Alt picks the colour under the pointer (Maj + Alt: the secondary) and draws nothing', () => {
    const b = bench(brushTool, blank(), { sample: () => '#12345678' });
    b.drag([{ x: 10, y: 10 }], { alt: true });
    expect(b.doc().palette.primary).toBe('#12345678');
    expect(b.doc().palette.recent[0]).toBe('#12345678');
    b.drag([{ x: 10, y: 10 }], { alt: true, shift: true });
    expect(b.doc().palette.secondary).toBe('#12345678');
    expect(b.doc().layers).toHaveLength(0);
  });

  test('the ink layer of a choice: the one chosen, or among several the topmost ink one', () => {
    const b = bench(brushTool, withRects(2));
    b.drag(line(300));
    const doc = b.doc();
    const [r1, r2, ink] = doc.layers; // no layer chosen: the ink one on top
    expect(brushTarget(doc, [])).toBeNull();
    expect(brushTarget(doc, [r2.id])).toBe(r2.id);
    expect(brushTarget(doc, [r1.id, ink.id, r2.id])).toBe(ink.id);
    expect(brushTarget(doc, [r1.id, r2.id])).toBe(r2.id);
  });
});

describe('a stroke stays an object (« Traits »)', () => {
  const twoStrokes = () => {
    const b = bench(brushTool, blank());
    b.drag(line(100));
    b.drag(line(200));
    b.store.getState().setOptions('brush', { pick: true });
    return b;
  };

  test('a click chooses the stroke under it, shown by its outline; elsewhere, none', () => {
    const b = twoStrokes();
    const ink = inks(b.doc())[0];
    expect(strokeAt(b.doc(), { x: 150, y: 205 })).toEqual({ layer: ink.id, stroke: ink.strokes[1].id });
    b.drag([{ x: 150, y: 205 }]);
    expect(b.store.getState().stroke).toEqual({ layer: ink.id, stroke: ink.strokes[1].id });
    expect(strokeMarks(b.doc(), b.store.getState().stroke)).toHaveLength(1);
    b.drag([{ x: 600, y: 600 }]);
    expect(b.store.getState().stroke).toBeNull();
    expect(b.doc().layers).toHaveLength(1); // nothing was drawn
  });

  test('dragging moves that stroke alone, one step', () => {
    const b = twoStrokes();
    const before = inks(b.doc())[0];
    b.drag([
      { x: 150, y: 105 },
      { x: 160, y: 125 },
      { x: 170, y: 145 },
    ]);
    const after = inks(b.doc())[0];
    const c = chosenStroke(b.doc(), b.store.getState().stroke);
    expect(c?.stroke.id).toBe(before.strokes[0].id);
    expect(strokeAt(b.doc(), { x: 170, y: 145 })?.stroke).toBe(before.strokes[0].id);
    expect(strokeAt(b.doc(), { x: 150, y: 205 })?.stroke).toBe(before.strokes[1].id);
    expect(after.strokes).toHaveLength(2);
    b.store.getState().undo();
    expect(strokeAt(b.doc(), { x: 150, y: 105 })?.stroke).toBe(before.strokes[0].id);
  });

  test('the primary colour recolours the chosen stroke alone; Suppr deletes it', () => {
    const b = twoStrokes();
    b.drag([{ x: 150, y: 205 }]);
    const s = b.store.getState();
    const next = pickColour(s.history.present.doc, s, 'primary', '#ff0000ff');
    expect(inks(next)[0].strokes.map(x => x.colour === '#ff0000ff')).toEqual([false, true]);
    runCommand({ kind: 'delete' }, b.store);
    expect(inks(b.doc())[0].strokes).toHaveLength(1);
    expect(b.doc().layers).toHaveLength(1);
    expect(b.store.getState().stroke).toBeNull();
  });
});
