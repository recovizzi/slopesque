// @vitest-environment happy-dom
// The sound's pieces (openspec add-sound-player, ui-library « Jauge de volume », « Barres du son »): Equalizer's
// markup; VolumeGauge — a slider from 0 to 100, its value shown (red while muted: a class), the keys, the wheel (a step
// per notch, a trackpad's fine moves added up, the page not scrolled), a click and a drag along its line.
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { renderToStaticMarkup as html } from 'react-dom/server';
import { describe, expect, test, vi } from 'vitest';
import { Equalizer, VolumeGauge } from '..';
import { wheelSteps } from './VolumeGauge';
import { outline } from '../../testing/outline';

describe('Equalizer', () => {
  test('three bars, hidden from screen readers; on, muted as classes', () => {
    expect(outline(<Equalizer on />)).toEqual({
      tag: 'span',
      classes: ['equalizer', 'is-on'],
      attrs: { 'aria-hidden': 'true' },
      children: [{ tag: 'i' }, { tag: 'i' }, { tag: 'i' }],
    });
    expect(html(<Equalizer on={false} muted className="x" />)).toMatch(/^<span class="equalizer is-muted x"/);
  });
});

function Gauge({ start = 70, muted = false, onChange = vi.fn<(v: number) => void>(), horizontal = false }) {
  const [v, setV] = useState(start);
  return (
    <VolumeGauge
      label="Volume"
      value={v}
      muted={muted}
      orientation={horizontal ? 'horizontal' : 'vertical'}
      onChange={n => {
        onChange(n);
        setV(n);
      }}
    />
  );
}
const slider = () => screen.getByRole('slider', { name: 'Volume' });

describe('VolumeGauge', () => {
  test('a slider from 0 to 100, its value shown (« 70 » vertical, « 70 % » flat), muted: said and marked', () => {
    const { rerender } = render(<VolumeGauge label="Volume" value={70} onChange={() => undefined} />);
    expect(slider().getAttribute('aria-valuenow')).toBe('70');
    expect(slider().getAttribute('aria-orientation')).toBe('vertical');
    expect(slider().textContent).toBe('70');
    expect(slider().getAttribute('style')).toContain('--v: 0.7');
    rerender(<VolumeGauge label="Volume" value={70} onChange={() => undefined} muted orientation="horizontal" />);
    expect(slider().textContent).toBe('70 %');
    expect(slider().className).toBe('volume-gauge horizontal is-muted');
    expect(slider().getAttribute('aria-valuetext')).toBe('70 %, son coupé');
    expect(slider().textContent).not.toContain('coupé');
  });

  test('the keys: arrows by a step, Page by 10, Début and Fin; held to 0 → 100', async () => {
    const changed = vi.fn<(v: number) => void>();
    render(<Gauge start={95} onChange={changed} />);
    slider().focus();
    await userEvent.keyboard('{ArrowUp}{ArrowUp}');
    expect(changed.mock.calls.map(c => c[0])).toEqual([100, 100]);
    await userEvent.keyboard('{ArrowDown}{PageDown}{Home}{End}{ArrowLeft}');
    expect(changed.mock.calls.slice(2).map(c => c[0])).toEqual([95, 85, 0, 100, 95]);
  });

  test('the wheel: a notch a step up or down, the page not scrolled; two quick notches both count', () => {
    const changed = vi.fn<(v: number) => void>();
    render(<Gauge start={50} onChange={changed} />);
    const up = new WheelEvent('wheel', { deltaY: -100, cancelable: true });
    act(() => {
      slider().dispatchEvent(up);
    });
    expect(up.defaultPrevented).toBe(true);
    act(() => {
      slider().dispatchEvent(new WheelEvent('wheel', { deltaY: -100, cancelable: true }));
    });
    expect(changed.mock.calls.map(c => c[0])).toEqual([55, 60]);
    fireEvent.wheel(slider(), { deltaY: 120 });
    expect(changed).toHaveBeenLastCalledWith(55);
  });

  test('a trackpad’s fine moves add up to a notch; lines and pages count as notches', () => {
    const acc = { v: 0 };
    expect(wheelSteps({ deltaX: 0, deltaY: -20, deltaMode: 0 }, acc)).toBe(0);
    expect(wheelSteps({ deltaX: 0, deltaY: -20, deltaMode: 0 }, acc)).toBe(0);
    expect(wheelSteps({ deltaX: 0, deltaY: -20, deltaMode: 0 }, acc)).toBe(1);
    expect(wheelSteps({ deltaX: 0, deltaY: 3, deltaMode: 1 }, acc)).toBe(-1);
    expect(wheelSteps({ deltaX: 60, deltaY: 0, deltaMode: 0 }, acc)).toBe(1);
  });

  test('a click and a drag along the line set the value (vertical: from the bottom)', () => {
    const changed = vi.fn<(v: number) => void>();
    render(<Gauge start={10} onChange={changed} />);
    const track = slider().querySelector('.volume-gauge-track')!;
    track.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: 100, width: 4, height: 100 });
    fireEvent.pointerDown(slider(), { button: 0, clientX: 2, clientY: 125, pointerId: 1 });
    expect(changed).toHaveBeenLastCalledWith(75);
    expect(slider().hasAttribute('data-drag')).toBe(true);
    fireEvent.pointerMove(slider(), { clientX: 2, clientY: 190, pointerId: 1 });
    expect(changed).toHaveBeenLastCalledWith(10);
    fireEvent.pointerUp(slider(), { pointerId: 1 });
    fireEvent.pointerMove(slider(), { clientX: 2, clientY: 100, pointerId: 1 });
    expect(changed).toHaveBeenLastCalledWith(10);
    expect(slider().hasAttribute('data-drag')).toBe(false);
  });

  test('laid flat: from the left', () => {
    const changed = vi.fn<(v: number) => void>();
    render(<Gauge horizontal onChange={changed} />);
    const track = slider().querySelector('.volume-gauge-track')!;
    track.getBoundingClientRect = () => DOMRect.fromRect({ x: 100, y: 0, width: 200, height: 4 });
    fireEvent.pointerDown(slider(), { button: 0, clientX: 150, clientY: 2, pointerId: 1 });
    expect(changed).toHaveBeenLastCalledWith(25);
  });
});
