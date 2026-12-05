// @vitest-environment happy-dom
// Slider: the value is a button; a click swaps in a number field; Enter or blur commits (clamped, at the step), Escape
// and a non-number give up; the slider keeps its name and value for assistive technology.
import { readFileSync } from 'node:fs';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { Slider } from '..';
import { parseSliderValue } from './Slider';

afterEach(cleanup);

function Host({ onChange = () => {}, step }: { onChange?: (n: number) => void; step?: number }) {
  const [v, setV] = useState(12);
  return (
    <Slider
      label="Épaisseur"
      min={1}
      max={100}
      step={step}
      unit=" px"
      value={v}
      onChange={n => {
        setV(n);
        onChange(n);
      }}
    />
  );
}
const valueButton = () => screen.getByRole('button', { name: 'Saisir la valeur' });
const field = () => screen.getByRole<HTMLInputElement>('spinbutton');

describe('Slider', () => {
  test('a named slider with its value as a button', () => {
    render(<Host />);
    expect(screen.getByRole<HTMLInputElement>('slider', { name: 'Épaisseur' }).value).toBe('12');
    expect(valueButton().textContent).toBe('12 px');
    expect(screen.getByText('Épaisseur').className).toBe('slider-label');
  });
  test('compact: no visible label, still the slider’s name', () => {
    render(<Slider compact label="Zoom" min={0} max={3} value={1} onChange={() => {}} />);
    expect(screen.queryByText('Zoom')).toBeNull();
    expect(screen.getByRole('slider', { name: 'Zoom' })).toBeTruthy();
  });
  test('a click on the value: a focused field with it; Enter clamps 250 to 100', async () => {
    const onChange = vi.fn();
    render(<Host onChange={onChange} />);
    await userEvent.click(valueButton());
    expect(document.activeElement).toBe(field());
    expect(field().value).toBe('12');
    await userEvent.keyboard('250{Enter}');
    expect(onChange).toHaveBeenCalledWith(100);
    expect(screen.queryByRole('spinbutton')).toBeNull();
    expect(valueButton().textContent).toBe('100 px');
    expect(screen.getByRole<HTMLInputElement>('slider').value).toBe('100');
  });
  test('Escape gives up: 12 px stays', async () => {
    const onChange = vi.fn();
    render(<Host onChange={onChange} />);
    await userEvent.click(valueButton());
    await userEvent.keyboard('40{Escape}');
    expect(onChange).not.toHaveBeenCalled();
    expect(valueButton().textContent).toBe('12 px');
  });
  test('leaving the field commits, once', async () => {
    const onChange = vi.fn();
    render(<Host onChange={onChange} />);
    await userEvent.click(valueButton());
    await userEvent.keyboard('0');
    fireEvent.blur(field());
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(valueButton().textContent).toBe('1 px');
  });
  test('something that is not a number is dropped', async () => {
    const onChange = vi.fn();
    render(<Host onChange={onChange} />);
    await userEvent.click(valueButton());
    fireEvent.change(field(), { target: { value: 'abc' } });
    await userEvent.keyboard('{Enter}');
    expect(onChange).not.toHaveBeenCalled();
    expect(valueButton().textContent).toBe('12 px');
  });
  test('the keyboard on the slider itself', () => {
    const onChange = vi.fn();
    render(<Host onChange={onChange} />);
    fireEvent.change(screen.getByRole('slider'), { target: { value: '30' } });
    expect(onChange).toHaveBeenCalledWith(30);
    expect(valueButton().textContent).toBe('30 px');
  });
  test('the value’s box is as wide in both states', async () => {
    render(<Host />);
    const width = valueButton().style.getPropertyValue('--slider-chars');
    await userEvent.click(valueButton());
    expect(field().style.getPropertyValue('--slider-chars')).toBe(width);
  });
});

describe('the value reserves its longest', () => {
  test('the box is as wide as the longest of the bounds and the value, the unit and a margin included', () => {
    const { rerender } = render(<Slider compact label="Lissage" min={0} max={100} value={6} onChange={() => {}} />);
    const chars = () => Number(valueButton().style.getPropertyValue('--slider-chars'));
    expect(chars()).toBe(4); // « 100 » and a margin, though the value is « 6 »
    rerender(<Slider compact label="Lissage" min={0} max={100} unit=" %" value={6} onChange={() => {}} />);
    expect(chars()).toBe(6); // « 100 % »
  });
  test('the value never shrinks, the track does (slider.css)', () => {
    const css = readFileSync('src/design/composites/slider.css', 'utf8');
    expect(css).toMatch(/\.slider-value \{[^}]*flex: none;/);
    expect(css).toMatch(/\.slider > input\[type='range'\] \{[^}]*min-width: 0;/);
  });
});

describe('parseSliderValue', () => {
  test('clamped, at the step, a comma accepted, no number: null', () => {
    expect(parseSliderValue('250', 1, 100, 1)).toBe(100);
    expect(parseSliderValue('-4', 1, 100, 1)).toBe(1);
    expect(parseSliderValue('12.6', 1, 100, 1)).toBe(13);
    expect(parseSliderValue('1,234', 1, 3, 0.01)).toBe(1.23);
    expect(parseSliderValue('7', 0, 100, 5)).toBe(5);
    expect(parseSliderValue('', 1, 100, 1)).toBeNull();
    expect(parseSliderValue('abc', 1, 100, 1)).toBeNull();
  });
});
