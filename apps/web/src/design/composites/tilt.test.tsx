// @vitest-environment happy-dom
// Tilt: a piece that leans toward the pointer, with its light.
import { act, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { Tilt } from '..';
import { useTilt } from './Tilt';
import { outline } from '../../testing/outline';

/** The media queries that match: a real pointer, « réduire les animations ». */
let media = { fine: true, still: false };

let frames: FrameRequestCallback[] = [];

/** Every frame until the values settle. */
const settle = () => {
  for (let n = 0; frames.length && n < 500; n++) frames.shift()!(n * 16);
};

beforeEach(() => {
  media = { fine: true, still: false };
  frames = [];
  vi.stubGlobal('matchMedia', (q: string) => ({
    matches: q.includes('reduced-motion') ? media.still : q.includes('pointer: fine') && media.fine,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
  vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => frames.push(f));
  vi.stubGlobal('cancelAnimationFrame', () => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('Tilt', () => {
  test('a div holding what leans and its light; a button (type button), lifted', () => {
    expect(outline(<Tilt className="c">x</Tilt>)).toEqual({
      tag: 'div',
      classes: ['c', 'tilt'],
      children: [{ tag: 'span', classes: ['tilt-in'], children: ['x', { tag: 'span', classes: ['tilt-glare'] }] }],
    });
    expect(
      outline(
        <Tilt as="button" lifted aria-label="Atout 21">
          x
        </Tilt>,
      ),
    ).toEqual({
      tag: 'button',
      classes: ['lifted', 'tilt'],
      attrs: { 'aria-label': 'Atout 21', type: 'button' },
      children: [{ tag: 'span', classes: ['tilt-in'], children: ['x', { tag: 'span', classes: ['tilt-glare'] }] }],
    });
  });

  function Card({ off, max }: { off?: boolean; max?: number }) {
    const ref = useTilt<HTMLDivElement>({ off, max });
    return <div ref={ref} data-testid="card" />;
  }
  const setup = (props: { off?: boolean; max?: number } = {}) => {
    const r = render(<Card {...props} />);
    const el = r.getByTestId('card');
    vi.spyOn(el, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, width: 100, height: 100 } as DOMRect);
    const at = (x: number, y: number, pointerType = 'mouse') => {
      act(() => {
        fireEvent.pointerEnter(el, { pointerType });
        fireEvent.pointerMove(el, { pointerType, clientX: x, clientY: y });
        settle();
      });
    };
    const v = (name: string) => el.style.getPropertyValue(`--${name}`);
    return { el, at, v, r };
  };

  test('the pointer in the top-right corner: that corner goes back, the light there; flat again when it leaves', () => {
    const { el, at, v } = setup();
    at(100, 0);
    expect([v('tilt-x'), v('tilt-y'), v('glare-x'), v('glare-y'), v('glare-o')]).toEqual([
      '12.00',
      '12.00',
      '100.0%',
      '0.0%',
      '1.000',
    ]);
    expect(el.dataset.tilting).toBe('');
    at(25, 75);
    expect([v('tilt-x'), v('tilt-y')]).toEqual(['-6.00', '-6.00']);
    act(() => {
      fireEvent.pointerLeave(el, { pointerType: 'mouse' });
      settle();
    });
    expect([v('tilt-x'), v('tilt-y'), v('glare-o')]).toEqual(['0.00', '0.00', '0.000']);
    expect(el.dataset.tilting).toBeUndefined();
  });

  test('`max`: the largest lean', () => {
    const { at, v } = setup({ max: 5 });
    at(0, 100);
    expect([v('tilt-x'), v('tilt-y')]).toEqual(['-5.00', '-5.00']);
  });

  test('under « réduire les animations »: no lean, the light still follows', () => {
    media.still = true;
    const { at, v } = setup();
    at(100, 0);
    expect([v('tilt-x'), v('tilt-y'), v('glare-x'), v('glare-o')]).toEqual(['0.00', '0.00', '100.0%', '1.000']);
  });

  test('nothing without a real pointer (a touch screen), nor for a finger, nor while off', () => {
    media.fine = false;
    const a = setup();
    a.at(100, 0);
    expect(a.v('tilt-x')).toBe('');
    a.r.unmount();
    media.fine = true;
    const b = setup();
    b.at(100, 0, 'touch');
    expect(b.v('tilt-x')).toBe('');
    b.r.unmount();
    const c = setup({ off: true });
    c.at(100, 0);
    expect(c.v('glare-o')).toBe('0.000');
    expect(c.el.dataset.tilting).toBeUndefined();
  });
});
