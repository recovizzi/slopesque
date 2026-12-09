// @vitest-environment happy-dom
// An app that throws while rendering (AppBoundary, openspec add-personal-apps): its place says so, the other apps stay
// rendered; « Réessayer » renders it again, « Fermer » asks to close it.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { AppsStage } from './AppsStage';
import { NO_APPS } from './model';
import { useApps } from './store';

const crash = vi.hoisted(() => ({ on: true }));
vi.mock('./registry', () => ({
  loaderOf: (id: string) => ({
    load: () =>
      Promise.resolve({
        default: () => {
          if (id === 'poll' && crash.on) throw new Error('boom');
          return <p>{`contenu ${id}`}</p>;
        },
      }),
  }),
}));

beforeEach(() => {
  crash.on = true;
  vi.spyOn(console, 'error').mockImplementation(() => {});
  localStorage.clear();
  useApps.setState({ ...NO_APPS, scope: '', dots: {}, ask: null, launcher: false });
  useApps.getState().load('http://s|me');
});
afterEach(() => vi.restoreAllMocks());

test('the app that throws shows the message in its place; the other app is still rendered', async () => {
  useApps.getState().launch('text');
  useApps.getState().launch('poll');
  render(<AppsStage />);
  expect(await screen.findByText('Cette application a planté.')).toBeTruthy();
  expect(screen.getByText('contenu text')).toBeTruthy();
  expect(screen.getAllByText('Cette application a planté.')).toHaveLength(1);
});

test('« Réessayer » renders the app again; « Fermer » asks to close it', async () => {
  const user = userEvent.setup();
  useApps.getState().launch('poll');
  render(<AppsStage />);
  await screen.findByText('Cette application a planté.');
  await user.click(screen.getByRole('button', { name: 'Fermer' }));
  expect(useApps.getState().ask).toEqual({ kind: 'close', id: 'poll' });
  crash.on = false;
  await user.click(screen.getByRole('button', { name: 'Réessayer' }));
  expect(await screen.findByText('contenu poll')).toBeTruthy();
  expect(screen.queryByText('Cette application a planté.')).toBeNull();
});
