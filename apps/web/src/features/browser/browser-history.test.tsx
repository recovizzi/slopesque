// @vitest-environment happy-dom
// Précédent and Suivant (openspec: add-browser-app, « Précédent et Suivant »), outside the extension (no `chrome`: no
// tracking, only the addresses the app opens are stacked): greyed at the ends (aria-disabled, still focusable), back
// and forward reopen the entry in a frame made again, a new address drops the entries after; Alt+← / Alt+→ out of the
// address field; the stack kept for the next mount, forgotten when the app closes.
import type { AccountView, RoomState } from '@slopesque/shared';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

vi.mock('../../app/net', () => ({ request: () => Promise.resolve({ ok: true, value: null }) }));

const { useStore } = await import('../../app/store');
const { useApps } = await import('../apps/store');
const { NO_APPS } = await import('../apps/model');
const { BrowserApp } = await import('./BrowserApp');
const { resetBookmarks } = await import('./bookmarks');

beforeEach(() => {
  localStorage.clear();
  resetBookmarks();
  useApps.setState({ ...NO_APPS, scope: '', dots: {}, ask: null, launcher: false });
  useApps.getState().load('http://s|me');
  useStore.setState({
    account: { id: 'lea', name: 'Léa' } as AccountView,
    room: { room: { key: 'ABCD-EFGH', name: 'Salon', createdAt: 0 } } as RoomState,
  });
});
afterEach(() => {
  cleanup();
  useApps.getState().askClose('web');
  useApps.getState().accept();
  useStore.setState({ room: null, account: null });
});

const field = () => screen.getByRole<HTMLInputElement>('combobox', { name: 'Adresse du site' });
const frame = () => document.querySelector<HTMLIFrameElement>('iframe.browser-frame');
const back = () => screen.getByRole('button', { name: 'Précédent' });
const forward = () => screen.getByRole('button', { name: 'Suivant' });
/** [Précédent usable, Suivant usable] */
const states = () => [back(), forward()].map(b => b.getAttribute('aria-disabled') !== 'true');
const go = async (text: string) => {
  await userEvent.clear(field());
  await userEvent.type(field(), `${text}{Enter}`);
};
const A = 'https://a.example/',
  B = 'https://b.example/';

test('greyed at the ends; back and forward reopen the entry (a frame made again); a new address drops the rest', async () => {
  render(<BrowserApp />);
  expect(states()).toEqual([false, false]);
  expect(back().getAttribute('data-tip')).toBe('Page précédente (Alt+←)');
  expect(forward().getAttribute('data-tip')).toBe('Page suivante (Alt+→)');
  expect(back().compareDocumentPosition(field()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy(); // left of the field
  await go('a.example');
  expect(states()).toEqual([false, false]);
  await go('b.example');
  expect(states()).toEqual([true, false]);
  const before = frame();
  await userEvent.click(back());
  expect([frame()?.getAttribute('src'), field().value]).toEqual([A, A]);
  expect(frame()).not.toBe(before); // made again: never a navigation of the frame (the tab's history)
  expect(states()).toEqual([false, true]);
  await userEvent.click(back()); // greyed: nothing
  expect(frame()?.getAttribute('src')).toBe(A);
  expect(document.activeElement).toBe(back()); // still focusable
  await userEvent.click(forward());
  expect([frame()?.getAttribute('src'), field().value]).toEqual([B, B]);
  expect(states()).toEqual([true, false]);
  await go('c.example');
  await userEvent.click(back());
  await userEvent.click(back());
  await go('b.example'); // the next entry itself: a step to it, C kept
  expect(states()).toEqual([true, true]);
  await userEvent.click(back());
  await go('d.example'); // a new address after going back: B and C dropped
  expect(states()).toEqual([true, false]);
  await userEvent.click(back());
  expect(frame()?.getAttribute('src')).toBe(A);
});

test('Alt+← / Alt+→ out of the address field; in it, the field keeps them', async () => {
  render(<BrowserApp />);
  await go('a.example');
  await go('b.example');
  fireEvent.keyDown(field(), { key: 'ArrowLeft', altKey: true });
  expect(frame()?.getAttribute('src')).toBe(B);
  back().focus();
  const prevented = !fireEvent.keyDown(back(), { key: 'ArrowLeft', altKey: true });
  expect([prevented, frame()?.getAttribute('src')]).toEqual([true, A]);
  expect(!fireEvent.keyDown(back(), { key: 'ArrowLeft', altKey: true })).toBe(true); // at the end: still not the tab's
  fireEvent.keyDown(back(), { key: 'ArrowRight', altKey: true, ctrlKey: true }); // another chord: not ours
  expect(frame()?.getAttribute('src')).toBe(A);
  fireEvent.keyDown(back(), { key: 'ArrowRight', altKey: true });
  expect(frame()?.getAttribute('src')).toBe(B);
});

test('the stack kept for the next mount (the panel opened again), forgotten when the app closes', async () => {
  const { unmount } = render(<BrowserApp />);
  await go('a.example');
  await go('b.example');
  unmount();
  render(<BrowserApp />);
  expect(frame()?.getAttribute('src')).toBe(B);
  expect(states()).toEqual([true, false]);
  await userEvent.click(back());
  expect(frame()?.getAttribute('src')).toBe(A);
  cleanup();
  useApps.getState().askClose('web');
  useApps.getState().accept();
  render(<BrowserApp />);
  expect(frame()).toBeNull();
  expect(states()).toEqual([false, false]);
});
