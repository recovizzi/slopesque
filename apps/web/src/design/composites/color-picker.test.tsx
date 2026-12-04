// @vitest-environment happy-dom
// ColorPicker (openspec add-draw-app, ui-library « Sélecteur de couleur »): its parts named with their values, a code
// typed (whole: taken; 3 digits: on Enter; impossible: marked and ignored), the arrows on every part (Shift: big
// steps), the pointer on the square, a grey that keeps its hue.
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { ColorPicker } from '..';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

function Owned({ start, alpha, spy }: { start: string; alpha?: boolean; spy?: (v: string) => void }) {
  const [value, setValue] = useState(start);
  const change = (v: string) => {
    spy?.(v);
    setValue(v);
  };
  return <ColorPicker label="Couleur principale" value={value} onChange={change} alpha={alpha} />;
}
const slider = (name: string) => screen.getByRole('slider', { name });
const field = () => screen.getByRole<HTMLInputElement>('textbox', { name: 'Code hexa' });

describe('ColorPicker', () => {
  test('its parts: the square, the hue, the opacity (with alpha), the code; its colours from the value', () => {
    const html = renderToStaticMarkup(<ColorPicker value="#3399cc80" onChange={() => undefined} alpha />);
    expect(html).toContain('role="group" aria-label="Couleur"');
    expect(html).toContain('--cp-solid:#3399cc;--cp-color:#3399cc80');
    expect(html).toContain('aria-label="Opacité"');
    expect(html).toContain('value="#3399cc80"');
    const plain = renderToStaticMarkup(<ColorPicker value="#3399cc80" onChange={() => undefined} />);
    expect(plain).not.toContain('Opacité');
    expect(plain).toContain('value="#3399cc"');
  });
  test('typing #ff8800: the square, the hue and the preview turn orange, onChange gets #ff8800ff', async () => {
    const spy = vi.fn();
    render(<Owned start="#3399ccff" spy={spy} />);
    await userEvent.clear(field());
    await userEvent.type(field(), '#ff8800');
    expect(spy).toHaveBeenLastCalledWith('#ff8800ff');
    expect(slider('Teinte').getAttribute('aria-valuenow')).toBe('32');
    expect(slider('Teinte').getAttribute('aria-valuetext')).toBe('32°');
    expect(slider('Saturation et luminosité').getAttribute('aria-valuetext')).toBe(
      'Saturation 100 %, luminosité 100 %',
    );
    const group = screen.getByRole('group', { name: 'Couleur principale' });
    expect(group.style.getPropertyValue('--cp-solid')).toBe('#ff8800');
    expect(field().getAttribute('aria-invalid')).toBeNull();
  });
  test('a code that cannot be one is marked and ignored; leaving the field shows the colour again', async () => {
    const spy = vi.fn();
    render(<Owned start="#3399ccff" spy={spy} />);
    await userEvent.clear(field());
    await userEvent.type(field(), '#ff88zz');
    expect(field().getAttribute('aria-invalid')).toBe('true');
    expect(spy).not.toHaveBeenCalled();
    await userEvent.tab();
    expect(field().value).toBe('#3399cc');
    expect(field().getAttribute('aria-invalid')).toBeNull();
  });
  test('3 digits: taken on Enter; an unfinished code on Enter is marked', async () => {
    const spy = vi.fn();
    render(<Owned start="#3399ccff" alpha spy={spy} />);
    await userEvent.clear(field());
    await userEvent.type(field(), '#f80{Enter}');
    expect(spy).toHaveBeenLastCalledWith('#ff8800ff');
    expect(field().value).toBe('#ff8800ff');
    await userEvent.clear(field());
    await userEvent.type(field(), '#ff88{Enter}'); // 4 digits: a code (#ffff8888)
    expect(spy).toHaveBeenLastCalledWith('#ffff8888');
    await userEvent.clear(field());
    await userEvent.type(field(), '#ff880{Enter}');
    expect(field().getAttribute('aria-invalid')).toBe('true');
    expect(spy).toHaveBeenLastCalledWith('#ffff8888');
  });
  test('the arrows on every part, Shift by big steps', async () => {
    const spy = vi.fn();
    render(<Owned start="#ff0000ff" alpha spy={spy} />);
    slider('Teinte').focus();
    await userEvent.keyboard('{ArrowRight}');
    expect(slider('Teinte').getAttribute('aria-valuenow')).toBe('1');
    await userEvent.keyboard('{Shift>}{ArrowRight}{/Shift}');
    expect(slider('Teinte').getAttribute('aria-valuenow')).toBe('11');
    await userEvent.keyboard('{Home}');
    expect(spy).toHaveBeenLastCalledWith('#ff0000ff');
    slider('Opacité').focus();
    await userEvent.keyboard('{Shift>}{ArrowLeft}{/Shift}{ArrowDown}');
    expect(slider('Opacité').getAttribute('aria-valuetext')).toBe('89 %');
    expect(spy).toHaveBeenLastCalledWith('#ff0000e3');
    slider('Saturation et luminosité').focus();
    await userEvent.keyboard('{Shift>}{ArrowDown}{/Shift}{ArrowLeft}');
    expect(slider('Saturation et luminosité').getAttribute('aria-valuetext')).toBe('Saturation 99 %, luminosité 90 %');
  });
  test('a grey keeps its hue', async () => {
    render(<Owned start="#3399ccff" />);
    slider('Saturation et luminosité').focus();
    await userEvent.keyboard('{Home}'); // saturation 0: a grey
    expect(field().value).toBe('#cccccc');
    expect(slider('Teinte').getAttribute('aria-valuenow')).toBe('200');
  });
  test('the pointer on the square sets saturation (across) and value (up)', () => {
    const spy = vi.fn();
    render(<Owned start="#ff0000ff" spy={spy} />);
    const plane = slider('Saturation et luminosité');
    vi.spyOn(plane, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 200, 100));
    fireEvent.pointerDown(plane, { button: 0, clientX: 100, clientY: 25, pointerId: 1 });
    expect(plane.getAttribute('aria-valuetext')).toBe('Saturation 50 %, luminosité 75 %');
    expect(spy).toHaveBeenLastCalledWith('#bf6060ff');
  });
});
