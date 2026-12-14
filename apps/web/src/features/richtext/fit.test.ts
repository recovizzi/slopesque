// @vitest-environment happy-dom
// The automatic fitting (openspec: add-book-app, F-077, T-157): the largest scale by hundredths at which the text
// holds, measured in the page's own layout (a zoom on the box left out), the element's own scale put back.
import { describe, expect, test } from 'vitest';
import { fitScale, MIN_SCALE } from './fit';

/** A text `full` px high at scale 1, drawn under a zoom: its height follows `--book-scale`. */
function text(full: number, zoom = 1, width = 200) {
  const el = document.createElement('div');
  Object.defineProperty(el, 'offsetWidth', { value: width });
  el.getBoundingClientRect = () => {
    const k = Number(el.style.getPropertyValue('--book-scale') || 1);
    return { width: width * zoom, height: full * k * zoom } as DOMRect;
  };
  return el;
}

describe('fitScale', () => {
  test('1 when the text holds as it is', () => {
    expect(fitScale(text(200), 240)).toBe(1);
    expect(fitScale(text(240.4), 240)).toBe(1);
  });

  test('the largest hundredth that holds', () => {
    // 300 px into 240: 0.80 holds (240), 0.81 overflows (243)
    expect(fitScale(text(300), 240)).toBe(0.8);
    expect(fitScale(text(1000), 333)).toBe(0.33);
  });

  test("the page's zoom on the box is left out", () => {
    expect(fitScale(text(300, 0.25), 240)).toBe(0.8);
    expect(fitScale(text(300, 3), 240)).toBe(0.8);
  });

  test('never under its smallest scale', () => {
    expect(fitScale(text(100_000), 10)).toBe(MIN_SCALE);
  });

  test("puts the element's own scale back", () => {
    const el = text(300);
    fitScale(el, 240);
    expect(el.style.getPropertyValue('--book-scale')).toBe('');
    el.style.setProperty('--book-scale', '0.5');
    fitScale(el, 240);
    expect(el.style.getPropertyValue('--book-scale')).toBe('0.5');
  });
});
