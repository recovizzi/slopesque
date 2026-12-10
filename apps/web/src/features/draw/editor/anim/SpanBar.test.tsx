// @vitest-environment happy-dom
// A layer's span bar: its two handles dragged (one step for the drag, undone as one) or moved by ← / →, never a
// discontinuous span; a span with no frame left flagged; no bar for the animated layer or in a still document.
import { spanIndices } from '@slopesque/draw';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, test } from 'vitest';
import { EditorContext, useLevelDoc } from '../store/context';
import { animated } from '../test/anim';
import { plus, storeOf, withRects } from '../test/docs';
import { SpanBar } from './SpanBar';

/** The row: the layer read from the store, as the layers panel does. */
function Row({ id }: { id: string }) {
  const layer = useLevelDoc().layers.find(l => l.id === id);
  return layer ? <SpanBar layer={layer} /> : null;
}

function mount(n = 11) {
  const doc0 = animated(n);
  const rect = withRects(1).layers[0];
  const doc = plus(doc0, rect);
  const store = storeOf(doc);
  const view = render(
    <EditorContext value={store}>
      <Row id={rect.id} />
    </EditorContext>,
  );
  // the bar is 100 px wide at x = 0: frame i of 11 is at x = i * 10
  const bar = view.container.querySelector<HTMLElement>('.draw-span')!;
  bar.getBoundingClientRect = () =>
    ({ left: 0, width: 100, right: 100, top: 0, bottom: 0, height: 0, x: 0, y: 0 }) as DOMRect;
  const layer = () => store.getState().history.present.doc.layers.find(l => l.id === rect.id)!;
  const span = () => spanIndices(store.getState().history.present.doc, layer());
  return { store, span, layer, bar, rect };
}

const handle = (which: 'Première' | 'Dernière') => screen.getByRole('button', { name: new RegExp(`^${which} image`) });

describe('the span handles', () => {
  test('a layer with no span: both handles at the ends of the strip', () => {
    const { span } = mount();
    expect(span()).toBe('all');
    expect(handle('Première').getAttribute('aria-label')).toBe('Première image du calque : 1');
    expect(handle('Dernière').getAttribute('aria-label')).toBe('Dernière image du calque : 11');
  });

  test('dragging an end: the span follows, the whole drag is one step', () => {
    const { store, span } = mount();
    const h = handle('Dernière');
    fireEvent.pointerDown(h, { button: 0, pointerId: 1 });
    fireEvent.pointerMove(h, { clientX: 70, pointerId: 1 });
    fireEvent.pointerMove(h, { clientX: 40, pointerId: 1 });
    fireEvent.pointerUp(h, { pointerId: 1 });
    expect(span()).toEqual({ from: 0, to: 4 });
    const g = handle('Première');
    fireEvent.pointerDown(g, { button: 0, pointerId: 1 });
    fireEvent.pointerMove(g, { clientX: 20, pointerId: 1 });
    fireEvent.pointerUp(g, { pointerId: 1 });
    expect(span()).toEqual({ from: 2, to: 4 });
    act(() => store.getState().undo());
    expect(span()).toEqual({ from: 0, to: 4 });
    act(() => store.getState().undo());
    expect(span()).toBe('all');
  });

  test('an end dragged past the other: still one run of frames', () => {
    const { span } = mount();
    const h = handle('Première');
    fireEvent.pointerDown(h, { button: 0, pointerId: 1 });
    fireEvent.pointerMove(h, { clientX: 30, pointerId: 1 });
    fireEvent.pointerUp(h, { pointerId: 1 });
    const e = handle('Dernière');
    fireEvent.pointerDown(e, { button: 0, pointerId: 1 });
    fireEvent.pointerMove(e, { clientX: 10, pointerId: 1 });
    fireEvent.pointerUp(e, { pointerId: 1 });
    expect(span()).toEqual({ from: 1, to: 3 });
  });

  test('← and → move the focused end by a frame, each a step; they stop at the other end and at the strip', () => {
    const { store, span } = mount(4);
    const last = handle('Dernière');
    fireEvent.keyDown(last, { key: 'ArrowLeft' });
    fireEvent.keyDown(last, { key: 'ArrowLeft' });
    expect(span()).toEqual({ from: 0, to: 1 });
    const first = handle('Première');
    fireEvent.keyDown(first, { key: 'ArrowRight' });
    fireEvent.keyDown(first, { key: 'ArrowRight' }); // cannot pass the last
    expect(span()).toEqual({ from: 1, to: 1 });
    fireEvent.keyDown(handle('Dernière'), { key: 'ArrowRight' });
    fireEvent.keyDown(handle('Dernière'), { key: 'ArrowRight' });
    fireEvent.keyDown(handle('Dernière'), { key: 'ArrowRight' });
    expect(span()).toEqual({ from: 1, to: 3 });
    act(() => store.getState().undo());
    expect(span()).toEqual({ from: 1, to: 2 });
    fireEvent.keyDown(handle('Première'), { key: 'a' }); // another key: nothing
    expect(span()).toEqual({ from: 1, to: 2 });
  });

  test('a secondary button does not grab', () => {
    const { span } = mount();
    const h = handle('Dernière');
    fireEvent.pointerDown(h, { button: 2, pointerId: 1 });
    fireEvent.pointerMove(h, { clientX: 10, pointerId: 1 });
    expect(span()).toBe('all');
  });
});
