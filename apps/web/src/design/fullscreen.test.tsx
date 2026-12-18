// @vitest-environment happy-dom
// useFullscreen: without an element, the panel's document in full screen, whatever is; with one, that element only;
// the toggle asks the browser, out when anything is in full screen; a refusal leaves things as they are.
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useRef } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { useFullscreen } from '.';

let full: Element | null = null;
const exit = vi.fn(() => Promise.resolve());
Object.defineProperty(document, 'fullscreenElement', { configurable: true, get: () => full });
Object.defineProperty(document, 'exitFullscreen', { configurable: true, value: exit });
const into = (el: Element | null) => {
  full = el;
  act(() => void document.dispatchEvent(new Event('fullscreenchange')));
};
afterEach(() => {
  full = null;
  exit.mockClear();
});

function Panel() {
  const [on, toggle] = useFullscreen();
  return <button onClick={toggle}>{on ? 'plein écran' : 'fenêtre'}</button>;
}
function Player() {
  const box = useRef<HTMLDivElement>(null);
  const [on, toggle] = useFullscreen(box);
  return (
    <div ref={box} data-testid="box">
      <button onClick={toggle}>{on ? 'lecteur plein' : 'lecteur'}</button>
    </div>
  );
}

test('the document: on whatever is in full screen; the toggle asks for the document, then out', async () => {
  const ask = vi.fn(() => Promise.reject(new Error('no gesture')));
  document.documentElement.requestFullscreen = ask;
  render(<Panel />);
  await userEvent.click(screen.getByRole('button', { name: 'fenêtre' }));
  expect(ask).toHaveBeenCalledTimes(1);
  into(document.body);
  await userEvent.click(screen.getByRole('button', { name: 'plein écran' }));
  expect(exit).toHaveBeenCalledTimes(1);
});

test('an element: on only while it is the one in full screen', async () => {
  render(<Player />);
  const box = screen.getByTestId('box');
  const ask = vi.fn(() => Promise.resolve());
  box.requestFullscreen = ask;
  await userEvent.click(screen.getByRole('button', { name: 'lecteur' }));
  expect(ask).toHaveBeenCalledTimes(1);
  into(document.body);
  expect(screen.getByRole('button', { name: 'lecteur' })).toBeTruthy();
  into(box);
  expect(screen.getByRole('button', { name: 'lecteur plein' })).toBeTruthy();
});
