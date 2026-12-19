// @vitest-environment happy-dom
// The 2D reader (spec « Lecteur de secours sans WebGL »): a browser without WebGL 2 reads the book's spreads as
// pictures, with the same label and address as the 3D reader; the pictures of the spreads left far behind are freed;
// − and + zoom the double page, dragged once zoomed.
import { expect, test, vi } from 'vitest';
import { word, type Words } from '../i18n.js';
import { flatPictures, openReader } from './test-support.js';

vi.mock('../support.js', () => ({ webgl2Available: () => false }));
// never made without WebGL 2 (and three left unloaded)
vi.mock('../engine/engine.js', () => ({ BookEngine: class {} }));

test('without WebGL 2, the book opens in 2D at its address; turning on, the far spreads’ pictures are freed', async () => {
  const host = await openReader(6, '#page-3');
  await vi.waitFor(() => expect(flatPictures(host).filter(s => s.startsWith('blob:'))).toHaveLength(2));
  expect(host.querySelector('.mph-message')?.textContent).toBe(word('fr', 'noWebgl'));
  expect(host.querySelector('.mph-indicator')?.textContent).toMatch(/3/);
  expect(location.hash).toBe('#page-2');
  expect(host.querySelector('canvas')).toBeNull();

  const first = flatPictures(host);
  const freed = vi.spyOn(URL, 'revokeObjectURL');
  for (let i = 0; i < 3; i++) dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
  expect(location.hash).toBe('#page-8');
  await vi.waitFor(() => expect(flatPictures(host)).not.toEqual(first));
  await vi.waitFor(() => expect(freed.mock.calls.map(c => c[0])).toEqual(expect.arrayContaining(first)));
  for (const shown of flatPictures(host)) expect(freed.mock.calls.map(c => c[0])).not.toContain(shown);
});

test('without WebGL 2, − and + zoom the double page, dragged once zoomed', async () => {
  // the reader started again, on a page of its own
  vi.resetModules();
  const host = await openReader(6, '#page-3');
  await vi.waitFor(() => expect(flatPictures(host)).toHaveLength(2));
  const box = host.querySelector<HTMLElement>('.mph-flat')!;
  for (const img of box.querySelectorAll('img')) {
    Object.defineProperty(img, 'offsetWidth', { value: 300 });
    Object.defineProperty(img, 'offsetHeight', { value: 400 });
  }
  const button = (name: keyof Words) =>
    host.querySelector<HTMLButtonElement>(`button[aria-label="${word('fr', name)}"]`)!;
  const drag = (dx: number) => {
    box.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, clientX: 100, clientY: 100 }));
    box.dispatchEvent(new PointerEvent('pointermove', { pointerId: 1, clientX: 100 + dx, clientY: 100 }));
    box.dispatchEvent(new PointerEvent('pointerup', { pointerId: 1, clientX: 100 + dx, clientY: 100 }));
  };
  drag(50);
  expect(box.style.transform).toBe('');
  button('zoomIn').click();
  expect(box.style.transform).toBe('translate(0px, 0px) scale(1.25)');
  expect(box.dataset.zoomed).toBe('true');
  drag(50);
  expect(box.style.transform).toBe('translate(50px, 0px) scale(1.25)');
  drag(-1000);
  expect(box.style.transform).toBe('translate(-375px, 0px) scale(1.25)');
  // the browser's own drag of a picture would cancel the pointer
  const own = new Event('dragstart', { bubbles: true, cancelable: true });
  box.querySelector('img')!.dispatchEvent(own);
  expect(own.defaultPrevented).toBe(true);
  dispatchEvent(new KeyboardEvent('keydown', { key: '+' }));
  expect(box.style.transform).toMatch(/scale\(1\.5625\)$/);
  dispatchEvent(new KeyboardEvent('keydown', { key: '−' }));
  button('zoomOut').click();
  expect(box.style.transform).toBe('');
  expect(box.dataset.zoomed).toBe('false');
});
