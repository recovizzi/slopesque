// @vitest-environment happy-dom
// A link of a message (openspec: add-browser-app; chat-activity, « Liens dans les messages »): its menu's two choices —
// the Navigateur opened on it, or a new tab (noopener, noreferrer).
import { cleanup, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { useApps } from '../../apps/store';
import { NO_APPS } from '../../apps/model';
import { LinkMenu } from './LinkMenu';
import { LinkPreview } from './LinkPreview';

let link: HTMLAnchorElement;
beforeEach(() => {
  localStorage.clear();
  useApps.setState({ ...NO_APPS, scope: '', dots: {}, ask: null, launcher: false });
  useApps.getState().load('http://s|me');
  link = document.body.appendChild(document.createElement('a'));
});
afterEach(() => {
  cleanup();
  link.remove();
});

test('« Ouvrir dans le navigateur intégré »: the Navigateur shown on the address', async () => {
  const onClose = vi.fn();
  render(<LinkMenu target={{ href: 'https://exemple.org/page', link }} onClose={onClose} />);
  expect(screen.getAllByRole('menuitem').map(i => i.textContent)).toEqual([
    'Ouvrir dans le navigateur intégré',
    'Ouvrir dans un nouvel onglet',
  ]);
  await userEvent.click(screen.getByRole('menuitem', { name: 'Ouvrir dans le navigateur intégré' }));
  expect(useApps.getState().active).toBe('web');
  expect(onClose).toHaveBeenCalled();
});

test('« Ouvrir dans un nouvel onglet »: a new tab, without the opener', async () => {
  const open = vi.spyOn(window, 'open').mockReturnValue(null);
  render(<LinkMenu target={{ href: 'https://exemple.org/page', link }} onClose={vi.fn()} />);
  await userEvent.click(screen.getByRole('menuitem', { name: 'Ouvrir dans un nouvel onglet' }));
  expect(open).toHaveBeenCalledWith('https://exemple.org/page', '_blank', 'noopener,noreferrer');
  expect(useApps.getState().active).toBeNull();
  open.mockRestore();
});

test('the preview card’s title: a plain click asks where; Ctrl keeps the browser’s tab', async () => {
  const onLink = vi.fn();
  const card = {
    kind: 'card' as const,
    url: 'https://exemple.org/page',
    site: 'Exemple',
    title: 'Une page',
    text: null,
    image: null,
    embed: null,
  };
  render(<LinkPreview p={card} playing={false} onPlay={vi.fn()} onLink={onLink} onOpen={vi.fn()} />);
  const title = screen.getByRole('link', { name: 'Une page' });
  await userEvent.click(title);
  expect(onLink).toHaveBeenCalledWith('https://exemple.org/page', title);
  onLink.mockClear();
  await userEvent.keyboard('{Control>}');
  await userEvent.click(title);
  await userEvent.keyboard('{/Control}');
  expect(onLink).not.toHaveBeenCalled();
});
