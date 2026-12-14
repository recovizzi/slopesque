// @vitest-environment happy-dom
// AppFrame: the bar (back, truncated title, status, middle, actions), the actions that fold into « ⋯ » by the width,
// the label written from a width, the filled button down to an icon, the body given the layout.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { AppFrame, type AppFrameAction, type FrameLayout } from '..';

const NARROW: FrameLayout = { width: 'narrow', low: false };
const NORMAL: FrameLayout = { width: 'normal', low: false };
const WIDE: FrameLayout = { width: 'wide', low: false };

function actions(on = vi.fn()): AppFrameAction[] {
  return [
    {
      id: 'versions',
      label: 'Versions',
      icon: 'history',
      labelFrom: 'normal',
      fold: 'narrow',
      onClick: () => on('versions'),
    },
    { id: 'read', label: 'Voir le livre', icon: 'bookOpen', labelFrom: 'wide', onClick: () => on('read') },
    { id: 'full', label: 'Plein écran', icon: 'fullscreen', fold: 'narrow', onClick: () => on('full') },
    { id: 'props', label: 'Propriétés', icon: 'sliders', fold: 'normal', onClick: () => on('props') },
    { id: 'done', label: 'Terminer', icon: 'send', primary: true, onClick: () => on('done') },
  ];
}
const sample = (layout: FrameLayout, on = vi.fn()) =>
  render(
    <AppFrame
      label="Ma Petite Histoire"
      title="Pipo le petit nuage"
      status="Enregistré"
      back={{ label: 'Retour à la bibliothèque', onClick: () => on('back') }}
      middle={<span>3 / 14</span>}
      actions={actions(on)}
      layout={layout}
    >
      {l => <p>corps {l.width}</p>}
    </AppFrame>,
  );

test('the region is named, the bar holds the title, its status and the middle; the body gets the layout', () => {
  sample(WIDE);
  const frame = screen.getByRole('region', { name: 'Ma Petite Histoire' });
  expect(frame.dataset.width).toBe('wide');
  expect(screen.getByText('Pipo le petit nuage').className).toBe('app-frame-name');
  expect(screen.getByText('Enregistré')).toBeTruthy();
  expect(screen.getByText('3 / 14')).toBeTruthy();
  expect(screen.getByText('corps wide')).toBeTruthy();
});

test('wide: every action in the bar, words where the width allows, no « ⋯ »', () => {
  sample(WIDE);
  expect(screen.getByRole('button', { name: 'Versions' }).textContent).toBe('Versions');
  expect(screen.getByRole('button', { name: 'Voir le livre' }).textContent).toBe('Voir le livre');
  expect(screen.getByRole('button', { name: 'Terminer' }).textContent).toBe('Terminer');
  expect(screen.queryByRole('button', { name: 'Plus d’actions' })).toBeNull();
});

test('normal: « Voir le livre » is an icon, the folded-from-normal action goes into « ⋯ »', async () => {
  const on = vi.fn();
  sample(NORMAL, on);
  expect(screen.getByRole('button', { name: 'Voir le livre' }).textContent).toBe('');
  expect(screen.queryByRole('button', { name: 'Propriétés' })).toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Plus d’actions' }));
  expect(screen.getAllByRole('menuitem').map(i => i.textContent)).toEqual(['Propriétés']);
  await userEvent.click(screen.getByRole('menuitem', { name: 'Propriétés' }));
  expect(on).toHaveBeenCalledWith('props');
  expect(screen.queryByRole('menu')).toBeNull();
});

test('narrow: the rare actions in « ⋯ » in the bar’s order, the filled button an icon with its name', async () => {
  const on = vi.fn();
  sample(NARROW, on);
  const done = screen.getByRole('button', { name: 'Terminer' });
  expect(done.textContent).toBe('');
  expect(done.querySelector('svg')).not.toBeNull();
  await userEvent.click(screen.getByRole('button', { name: 'Plus d’actions' }));
  expect(screen.getAllByRole('menuitem').map(i => i.textContent)).toEqual(['Versions', 'Plein écran', 'Propriétés']);
  await userEvent.click(screen.getByRole('menuitem', { name: 'Plein écran' }));
  expect(on).toHaveBeenCalledWith('full');
  await userEvent.click(screen.getByRole('button', { name: 'Retour à la bibliothèque' }));
  expect(on).toHaveBeenCalledWith('back');
});

test('a blocked action says why in the menu; low sets its class; `scroll={false}` has no ScrollArea', () => {
  const { container } = render(
    <AppFrame
      label="App"
      title="T"
      scroll={false}
      layout={{ width: 'narrow', low: true }}
      actions={[{ id: 'a', label: 'Publier', icon: 'upload', onClick: () => {}, blocked: 'Hors ligne' }]}
    >
      <p>x</p>
    </AppFrame>,
  );
  expect(container.querySelector('.app-frame')?.classList.contains('is-low')).toBe(true);
  expect(container.querySelector('.scroll-area')).toBeNull();
  expect(screen.getByRole('button', { name: 'Publier' }).getAttribute('aria-disabled')).toBe('true');
});

test('the actions of a layout: what the room asks (the properties’ button only where they are a drawer)', () => {
  const of = (l: FrameLayout): AppFrameAction[] =>
    l.width === 'wide' ? [] : [{ id: 'props', label: 'Propriétés', icon: 'sliders', onClick: () => {} }];
  const { rerender } = render(
    <AppFrame label="Livre" title="Pipo" actions={of} layout={WIDE}>
      corps
    </AppFrame>,
  );
  expect(screen.queryByRole('button', { name: 'Propriétés' })).toBeNull();
  rerender(
    <AppFrame label="Livre" title="Pipo" actions={of} layout={NORMAL}>
      corps
    </AppFrame>,
  );
  expect(screen.getByRole('button', { name: 'Propriétés' })).toBeTruthy();
});
