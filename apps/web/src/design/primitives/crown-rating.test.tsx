// @vitest-environment happy-dom
// CrownRating (openspec add-proposals-app, ui-library « Couronnes d'envie »): a slider 0–10 and its words; the pointer
// (a click on a half, a drag given once on release, 0 dragged past the first crown, a press beside it ignored, the
// mouse's pale preview); the keys (shown at once, given after the pause, at Entrée, on leaving; Échap takes it back);
// the others' average (faded gold, a line); greyed; and the `bulb` icon.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { renderToStaticMarkup as html } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { CrownRating, Icon, type CrownRatingProps } from '..';

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

type Props = Partial<CrownRatingProps> & { start?: number | null; given?: (v: number) => void };
/** The slider with its value kept, as an owner does (the given value shown at once); its five crowns laid out 26 px
 *  wide, 2 px apart, from x = 8. */
function Rated({ start = null, given = () => undefined, ...props }: Props) {
  const [v, setV] = useState(start);
  return (
    <CrownRating
      label="Ton envie"
      value={v}
      onChange={n => {
        given(n);
        setV(n);
      }}
      {...props}
    />
  );
}
const slider = () => screen.getByRole('slider', { name: 'Ton envie' });
function setup(props: Props = {}) {
  const given = vi.fn<(v: number) => void>();
  render(<Rated given={given} {...props} />);
  slider()
    .querySelectorAll('.crown-rating-cell')
    .forEach(
      (c, i) => (c.getBoundingClientRect = () => DOMRect.fromRect({ x: 8 + 28 * i, y: 0, width: 26, height: 26 })),
    );
  return given;
}
/** How far each crown is filled with my gold: the clip's width, in the 24-wide grid (0 without a fill). */
const fills = () =>
  [...slider().querySelectorAll('svg')].map(svg => {
    const fill = svg.querySelector('.crown-rating-fill');
    const id = fill?.getAttribute('clip-path')?.slice(5, -1);
    return id ? Number(svg.querySelector(`[id="${id}"] rect`)?.getAttribute('width')) : 0;
  });
const press = (x: number, type: 'pointerDown' | 'pointerMove' | 'pointerUp' = 'pointerDown') =>
  fireEvent[type](slider(), { button: 0, clientX: x, clientY: 10, pointerId: 1, pointerType: 'mouse' });

describe('CrownRating: a slider', () => {
  test('0 to 10, its value said in crowns and out of 10; without a value, no aria-valuenow', () => {
    render(<CrownRating label="Ton envie" value={null} onChange={() => undefined} />);
    expect(slider().getAttribute('aria-valuemin')).toBe('0');
    expect(slider().getAttribute('aria-valuemax')).toBe('10');
    expect(slider().hasAttribute('aria-valuenow')).toBe(false);
    expect(slider().getAttribute('aria-valuetext')).toBe('Pas encore d’avis');
    expect(slider().tabIndex).toBe(0);
    expect(slider().querySelectorAll('.crown-rating-cell svg[aria-hidden="true"]')).toHaveLength(5);
    cleanup();
    render(<CrownRating label="Ton envie" value={7} others={6.4} onChange={() => undefined} size="lg" />);
    expect(slider().getAttribute('aria-valuenow')).toBe('7');
    expect(slider().getAttribute('aria-valuetext')).toBe(
      '3,5 couronnes sur 5 (7 sur 10) ; moyenne des autres 6,4 sur 10',
    );
    expect(slider().className).toBe('crown-rating is-lg');
  });

  test('three crowns and a half: three full, one half, one empty', () => {
    setup({ start: 7 });
    expect(fills()).toEqual([21, 21, 21, 12, 0]);
  });

  test('the others’ average: faded gold up to it (continuous), a line where it ends', () => {
    setup({ start: 3, others: 8.4 });
    const faded = [...slider().querySelectorAll('svg')].map(s => !!s.querySelector('.crown-rating-faded'));
    expect(faded).toEqual([true, true, true, true, true]);
    expect(slider().querySelector('.crown-rating-others')).not.toBeNull();
    expect(slider().style.getPropertyValue('--others-i')).toBe('4');
    expect(Number(slider().style.getPropertyValue('--others-x'))).toBeCloseTo(0.125 + 0.75 * 0.2);
    cleanup();
    setup({ start: 3 });
    expect(slider().querySelector('.crown-rating-others, .crown-rating-faded')).toBeNull();
  });
});

describe('CrownRating: the pointer', () => {
  test('a click on the left half of the third crown gives 5, on its right half 6', () => {
    const given = setup();
    press(70);
    press(70, 'pointerUp');
    expect(given.mock.calls).toEqual([[5]]);
    press(80);
    press(80, 'pointerUp');
    expect(given.mock.calls).toEqual([[5], [6]]);
  });

  test('a drag: the bubble follows, the value is given once, on release', () => {
    const given = setup();
    press(10);
    expect(slider().querySelector('.crown-rating-bubble')?.textContent).toBe('1/10');
    expect(slider().hasAttribute('data-drag')).toBe(true);
    press(25, 'pointerMove');
    expect(slider().querySelector('.crown-rating-bubble')?.textContent).toBe('2/10');
    press(110, 'pointerMove'); // the fourth crown's right half
    expect(slider().querySelector('.crown-rating-bubble')?.textContent).toBe('8/10');
    expect(slider().getAttribute('aria-valuenow')).toBe('8');
    expect(given).not.toHaveBeenCalled();
    press(110, 'pointerUp');
    expect(given.mock.calls).toEqual([[8]]);
    expect(slider().querySelector('.crown-rating-bubble')).toBeNull();
    expect(slider().hasAttribute('data-drag')).toBe(false);
  });

  test('dragged left past the first crown: 0', () => {
    const given = setup({ start: 6 });
    press(40);
    press(2, 'pointerMove');
    press(2, 'pointerUp');
    expect(given.mock.calls).toEqual([[0]]);
  });

  test('a press beside the crowns does nothing; a release on the same value gives nothing', () => {
    const given = setup({ start: 4 });
    press(4);
    press(4, 'pointerUp');
    expect(slider().hasAttribute('data-drag')).toBe(false);
    press(50);
    press(50, 'pointerUp');
    expect(given).not.toHaveBeenCalled();
  });

  test('a cancelled drag (a scroll took the touch) gives nothing', () => {
    const given = setup();
    press(70);
    fireEvent.pointerCancel(slider(), { pointerId: 1 });
    press(70, 'pointerUp');
    expect(given).not.toHaveBeenCalled();
  });

  test('a mouse over it shows what a click would give, pale; leaving shows the value again', () => {
    setup({ start: 2 });
    press(70, 'pointerMove');
    expect(fills()).toEqual([21, 21, 12, 0, 0]);
    expect(slider().querySelectorAll('.crown-rating-fill.is-pale')).toHaveLength(3);
    expect(slider().getAttribute('aria-valuenow')).toBe('2');
    fireEvent.pointerLeave(slider());
    expect(fills()).toEqual([21, 0, 0, 0, 0]);
    expect(slider().querySelector('.is-pale')).toBeNull();
  });
});

describe('CrownRating: the keys', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  const key = (k: string) => fireEvent.keyDown(slider(), { key: k });

  test('shown at once, given 0.7 s after the last key', () => {
    const given = setup({ start: 6 });
    key('ArrowRight');
    expect(slider().getAttribute('aria-valuenow')).toBe('7');
    expect(slider().querySelector('.crown-rating-bubble')?.textContent).toBe('7/10');
    act(() => vi.advanceTimersByTime(500));
    key('ArrowRight');
    act(() => vi.advanceTimersByTime(500));
    expect(given).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(200));
    expect(given.mock.calls).toEqual([[8]]);
    expect(slider().querySelector('.crown-rating-bubble')).toBeNull();
  });

  test('→ then Entrée gives 7 at once (the scenario); Page, Début, Fin, a digit', () => {
    const given = setup({ start: 6 });
    key('ArrowRight');
    key('Enter');
    expect(given.mock.calls).toEqual([[7]]);
    act(() => vi.advanceTimersByTime(1000));
    expect(given).toHaveBeenCalledTimes(1);
    for (const [k, v] of [
      ['PageDown', 5],
      ['Home', 0],
      ['End', 10],
      ['3', 3],
    ] as const) {
      key(k);
      key('Enter');
      expect(given).toHaveBeenLastCalledWith(v);
    }
  });

  test('Échap takes the typed value back (the key kept from the window around); leaving gives it', () => {
    const given = setup({ start: 6 });
    key('ArrowLeft');
    const esc = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    act(() => void slider().dispatchEvent(esc));
    expect(esc.defaultPrevented).toBe(true);
    expect(slider().getAttribute('aria-valuenow')).toBe('6');
    act(() => vi.advanceTimersByTime(1000));
    expect(given).not.toHaveBeenCalled();
    const idle = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    act(() => void slider().dispatchEvent(idle));
    expect(idle.defaultPrevented).toBe(false); // nothing typed: Échap is the window's
    key('Home');
    fireEvent.blur(slider());
    expect(given.mock.calls).toEqual([[0]]);
  });
});

describe('CrownRating: greyed', () => {
  test('aria-disabled, still focusable, deaf to the pointer and the keys', () => {
    const given = setup({ start: 4, disabled: true });
    expect(slider().getAttribute('aria-disabled')).toBe('true');
    expect(slider().tabIndex).toBe(0);
    press(70);
    press(70, 'pointerUp');
    press(100, 'pointerMove');
    fireEvent.keyDown(slider(), { key: 'End' });
    fireEvent.keyDown(slider(), { key: 'Enter' });
    expect(fills()).toEqual([21, 21, 0, 0, 0]);
    expect(given).not.toHaveBeenCalled();
  });
});

test('the bulb icon: stroked like the others', () => {
  expect(html(<Icon name="bulb" />)).toMatch(/^<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke=/);
});
