// @vitest-environment happy-dom
// The canvas of a mounted editor on its current frame (add-draw-motion § 6.2, § 11): the engine shows the open level's
// frame view — an evolving layer at its state there, again at each frame —, a gesture's turn reaches the evolution,
// and a gesture the funnel leaves unchanged is shown again (the objects go back); a font becoming ready shows the
// frame again, its texts measured with it.
import {
  frameView,
  FULL_PROFILE,
  setLocked,
  updateLayer,
  withMotion,
  type DrawDocument,
  type TextLayer,
} from '@slopesque/draw';
import { act, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { drawFonts } from '../../../fonts';
import { fakeKit } from './test/fake-engine';
import { layerOf, withRects } from './test/docs';
import { countingText, evolving, wideCanvas } from './test/levels';

const fake = vi.hoisted(() => ({ current: null as ReturnType<typeof import('./test/fake-engine').fakeKit> | null }));
vi.mock('./fabric', () => ({ createFabric: () => fake.current!.kit }));

const { DrawEditor } = await import('./DrawEditor');
const { currentMeasure } = await import('./fonts/measure');

afterEach(() => vi.unstubAllGlobals());

function mount(document: DrawDocument) {
  fake.current = fakeKit();
  const onChange = vi.fn();
  const view = render(
    <DrawEditor
      profile={FULL_PROFILE}
      document={document}
      blobs={new Map()}
      onChange={onChange}
      onClose={() => {}}
      title="Mon dessin"
    />,
  );
  const root = view.container.querySelector<HTMLElement>('.draw-editor')!;
  return { onChange, root, engine: () => fake.current!.engines.at(-1)! };
}

/** A rectangle going from (100, 100) on frame 1 to (280, 100) on frame 10. */
function travelling() {
  const { doc, id } = evolving(10);
  const moved = updateLayer(doc, id, l => {
    const keys = l.motion!.keys.slice();
    keys[1] = { ...keys[1], pose: { ...keys[1].pose, t: { ...keys[1].pose.t, x: 280 } } };
    return withMotion(l, { keys });
  });
  return { doc: moved, id };
}

describe('the canvas on the current frame', () => {
  test('the engine shows each layer at its state on the frame shown', () => {
    const { doc, id } = travelling();
    const { root, engine } = mount(doc);
    expect(layerOf(engine().shown, id).t.x).toBe(100);
    fireEvent.keyDown(root, { key: '.' });
    expect(layerOf(engine().shown, id).t.x).toBeCloseTo(120);
    fireEvent.keyDown(root, { key: 'End' });
    expect(layerOf(engine().shown, id).t.x).toBe(280);
  });

  test('a rotation gesture on the « Fin »: its turn reads the passage’s sense and turns', () => {
    const { doc, id } = travelling();
    const { root, engine, onChange } = mount(doc);
    fireEvent.keyDown(root, { key: 'End' });
    const t = layerOf(engine().shown, id).t;
    act(() => engine().emit(l => l.transformed?.([{ id, t: { ...t, rotation: t.rotation + 90 } }], 450)));
    const saved: DrawDocument = onChange.mock.calls.at(-1)![0];
    expect(layerOf(saved, id).motion!.keys[0]).toMatchObject({ spin: 'cw', turns: 1 });
    expect(layerOf(engine().shown, id).t.rotation).toBe(t.rotation + 90);
  });

  test('a gesture that changes nothing (a locked layer) is shown again: its object goes back', () => {
    const doc = withRects(1);
    const id = doc.layers[0].id;
    const { engine, onChange } = mount(setLocked(doc, id, true));
    const shown = engine().shown!;
    const shows = engine().shows;
    const t = layerOf(shown, id).t;
    act(() => engine().emit(l => l.transformed?.([{ id, t: { ...t, x: t.x + 40 } }], null)));
    expect(onChange).not.toHaveBeenCalled();
    expect(engine().shows).toBe(shows + 1);
    expect(engine().shown).toBe(shown);
  });

  test('a font becoming ready shows the frame again: a counting text between its steps, measured with the font', async () => {
    vi.stubGlobal('OffscreenCanvas', wideCanvas());
    const { doc, id } = countingText('caveat');
    const { root, engine } = mount(doc);
    for (let i = 0; i < 5; i++) fireEvent.keyDown(root, { key: '.' });
    const estimated = (layerOf(engine().shown, id) as TextLayer).t.x;
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {}); // no FontFace in this test's page
    await act(() => drawFonts.load(['caveat']));
    warn.mockRestore();
    const fresh = countingText('caveat');
    const measured = (layerOf(frameView(fresh.doc, 5, { measure: currentMeasure() }), fresh.id) as TextLayer).t.x;
    expect(measured).not.toBe(estimated);
    expect((layerOf(engine().shown, id) as TextLayer).t.x).toBe(measured);
  });

  test('a font ready while a text is being written is not shown then: at the next change of the store', async () => {
    vi.stubGlobal('OffscreenCanvas', wideCanvas());
    const { doc, id } = countingText('marker');
    const { root, engine } = mount(doc);
    for (let i = 0; i < 5; i++) fireEvent.keyDown(root, { key: '.' });
    const estimated = (layerOf(engine().shown, id) as TextLayer).t.x;
    engine().writing = true;
    const shows = engine().shows;
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await act(() => drawFonts.load(['marker']));
    warn.mockRestore();
    expect(engine().shows).toBe(shows);
    engine().writing = false;
    act(() => engine().emit(l => l.selection?.([])));
    const fresh = countingText('marker');
    const measured = (layerOf(frameView(fresh.doc, 5, { measure: currentMeasure() }), fresh.id) as TextLayer).t.x;
    expect(measured).not.toBe(estimated);
    expect((layerOf(engine().shown, id) as TextLayer).t.x).toBe(measured);
  });
});
