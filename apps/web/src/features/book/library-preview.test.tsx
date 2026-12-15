// @vitest-environment happy-dom
// The home and the engine (F-001 to F-004, F-101): the welcome animation over the home already there, once in the
// panel's life, never when « Animation d'accueil » is off; in the development build, « Livre d'exemple » adds a drawn
// book (the studio's « Voir le livre » shows it: no card of the home does).
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { useStore } from '../../app/store';
import { resetApps, useApps } from '../apps/testing';
import { Library } from './Library';
import { resetLater } from './memory';
import { welcomeDue } from './preview';
import { resetSettings, saveSettings } from './settings';
import { MemoryBooks, type BookStore } from './storage';

let n = 0,
  scope = '',
  store: BookStore;

beforeEach(() => {
  localStorage.clear();
  resetSettings();
  resetLater();
  scope = `http://s|preview-${++n}`;
  resetApps(scope);
  useApps.setState({ active: 'book' });
  store = MemoryBooks.open(scope);
  useStore.setState({ toasts: [] });
});

const show = () => render(<Library scope={scope} store={store} />);
const welcome = () => document.querySelector('.mph-welcome');

describe('the home and the engine', () => {
  it('shows no welcome animation when it is off', async () => {
    saveSettings(scope, { splash: false });
    show();
    expect(await screen.findByRole('button', { name: 'Créer mon premier livre' })).toBeTruthy();
    expect(welcome()).toBeNull();
    expect(welcomeDue(true)).toBe(true);
  });

  it('plays the welcome animation over the home already there, once in the panel’s life', async () => {
    const first = show();
    expect(welcome()).not.toBeNull();
    expect(await screen.findByRole('button', { name: 'Créer mon premier livre' })).toBeTruthy();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(welcome()).toBeNull());
    first.unmount();
    show();
    expect(await screen.findByRole('button', { name: 'Créer mon premier livre' })).toBeTruthy();
    expect(welcome()).toBeNull();
  });

  it('adds a drawn book, from the empty home and from « Nouveau livre ▾ »; no card shows the book itself', async () => {
    saveSettings(scope, { splash: false });
    show();
    await userEvent.click(await screen.findByRole('button', { name: 'Livre d’exemple' }));
    await screen.findByText('Pipo le petit nuage', { selector: '.mph-book-title' });
    await userEvent.click(await screen.findByRole('button', { name: /Nouveau livre/ }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Livre d’exemple' }));
    await waitFor(() =>
      expect(screen.getAllByText('Pipo le petit nuage', { selector: '.mph-book-title' })).toHaveLength(2),
    );
    await userEvent.click(screen.getAllByRole('button', { name: 'Actions : Pipo le petit nuage' })[0]!);
    expect(screen.getByRole('menuitem', { name: 'Ouvrir' })).toBeTruthy();
    expect(screen.queryByRole('menuitem', { name: 'Voir le livre' })).toBeNull();
  });
});
