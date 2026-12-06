// @vitest-environment happy-dom
// The Propositions app's list (openspec: add-proposals-app): the room's cards and its two orders, a card that hides the
// others' average until I rated, « Modifier » and « Supprimer » for their author within the 15 minutes, rating, the
// empty state, no room, no server.
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

vi.mock('../../app/net', () => import('./test-kit').then(m => m.fakeNet));

const { useStore } = await import('../../app/store');
const { useApps } = await import('../apps/store');
const { NO_APPS } = await import('../apps/model');

const { ProposalsApp } = await import('./ProposalsApp');
const { useProposals } = await import('./store');
const { calls, card, handlers, rating, seat, serve, MIN, NOW } = await import('./test-kit');

beforeEach(() => {
  localStorage.clear();
  calls.length = 0;
  handlers.clear();
  useApps.setState({ ...NO_APPS, scope: '', dots: {}, ask: null, launcher: false });
  useApps.getState().load('http://s|me');
  useApps.getState().launch('proposals');
  seat();
});
afterEach(() => {
  cleanup();
  useProposals.getState().reset();
  useStore.setState({ room: null, account: null, conn: 'idle', toasts: [] });
});

const shown = () => [...document.querySelectorAll('.proposal-title')].map(t => t.textContent);

test('the list of the room: its head, its cards by date, the count', async () => {
  serve([card(3), card(2), card(1)]);
  render(<ProposalsApp />);
  await screen.findByText('Idée 3');
  expect(screen.getByText('Propositions')).toBeTruthy();
  expect(screen.queryByText('Les amis du jeudi')).toBeNull(); // the room's name is not in the head
  expect(shown()).toEqual(['Idée 3', 'Idée 2']);
  expect(screen.getByText('3 propositions')).toBeTruthy(); // the room's, not the page's
  expect(calls[0]).toEqual(['proposal:list', { sort: 'date', after: null }]);
  expect(screen.getByText('Une idée à proposer ?')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Nouvelle proposition' })).toBeTruthy();
});

test('« Afficher les plus anciennes » adds the next page after the cards held, without doubles', async () => {
  serve([card(3), card(2), card(1)]);
  render(<ProposalsApp />);
  await screen.findByText('Idée 3');
  await userEvent.click(screen.getByRole('button', { name: 'Afficher les plus anciennes' }));
  await screen.findByText('Idée 1');
  expect(calls.at(-1)).toEqual(['proposal:list', { sort: 'date', after: 2 }]);
  expect(shown()).toEqual(['Idée 3', 'Idée 2', 'Idée 1']);
  expect(screen.getByText('C’est tout pour ce salon.')).toBeTruthy();
});

test('« Par couronnes »: my rated first, then the intertitle, then the unrated', async () => {
  const a = card(1, { rating: rating(8, 5) }),
    b = card(2, { rating: rating(6, 5) }),
    c = card(3);
  serve([c, b, a], [a, b, c]);
  render(<ProposalsApp />);
  await screen.findByText('Idée 3');
  await userEvent.click(screen.getByRole('button', { name: 'Par couronnes' }));
  await waitFor(() => expect(shown()).toEqual(['Idée 1', 'Idée 2']));
  expect(calls.at(-1)).toEqual(['proposal:list', { sort: 'crowns', after: null }]);
  await userEvent.click(screen.getByRole('button', { name: 'Afficher les plus anciennes' }));
  await screen.findByText('Idée 3');
  const order = [...document.querySelectorAll('.proposal-title, .proposal-section')].map(e => e.textContent);
  expect(order).toEqual([
    'Idée 1',
    'Idée 2',
    'Pas encore notées par toi — leur moyenne reste cachée jusqu’à ton avis',
    'Idée 3',
  ]);
});

test('a card hides the others’ average until I rated, and shows it after', async () => {
  serve([card(2, { rating: rating(7, 6) }), card(1)]);
  render(<ProposalsApp />);
  await screen.findByText('Idée 2');
  const [rated, unrated] = [...document.querySelectorAll<HTMLElement>('.proposal-card')];
  expect(within(rated!).getByText('Toi : 7/10')).toBeTruthy();
  expect(within(rated!).getByText('les autres : 6,4/10 · 5 avis')).toBeTruthy();
  expect(within(unrated!).getByText('Ton envie ?')).toBeTruthy();
  expect(within(unrated!).getByText('4 avis')).toBeTruthy();
  expect(unrated!.textContent).not.toContain('les autres');
  expect(
    within(unrated!).getByRole('slider', { name: 'Ton envie pour « Idée 1 »' }).getAttribute('aria-valuenow'),
  ).toBeNull();
});

test('« Modifier » and « Supprimer » only for the author, within the 15 minutes', async () => {
  handlers.set('proposal:list', () => ({
    ok: true,
    value: {
      items: [
        card(3, { author: 'lea', at: NOW - 4 * MIN }),
        card(2, { author: 'max', at: NOW - 4 * MIN }),
        card(1, { author: 'lea', at: NOW - 16 * MIN }),
      ],
      more: false,
      total: 3,
    },
  }));
  render(<ProposalsApp />);
  await screen.findByText('Idée 3');
  const [mine, others, late] = [...document.querySelectorAll<HTMLElement>('.proposal-card')];
  expect(within(mine!).getByText('encore 11 min')).toBeTruthy();
  expect(within(mine!).getByRole('button', { name: 'Modifier' })).toBeTruthy();
  expect(within(mine!).getByRole('button', { name: 'Supprimer' })).toBeTruthy();
  for (const c of [others!, late!]) {
    expect(within(c).queryByRole('button', { name: 'Modifier' })).toBeNull();
    expect(within(c).queryByRole('button', { name: 'Supprimer' })).toBeNull();
    expect(c.textContent).not.toContain('encore');
  }
  expect(within(mine!).getByText('Toi')).toBeTruthy();
});

test('rating sends my value at once and shows the others’ average the server then brings', async () => {
  serve([card(1)]);
  handlers.set('proposal:rate', () => ({ ok: true, value: rating(10, 5) }));
  render(<ProposalsApp />);
  await screen.findByText('Idée 1');
  const slider = screen.getByRole('slider', { name: 'Ton envie pour « Idée 1 »' });
  slider.focus();
  await userEvent.keyboard('{End}{Enter}');
  await screen.findByText('les autres : 6,4/10 · 4 avis');
  expect(calls.find(c => c[0] === 'proposal:rate')).toEqual(['proposal:rate', { id: 1, value: 10 }]);
  expect(screen.getByText('Toi : 10/10')).toBeTruthy();
});

test('a refused rating puts the old one back and says why', async () => {
  serve([card(1)]);
  handlers.set('proposal:rate', () => ({ ok: false, error: 'Doucement : trop de réactions.' }));
  render(<ProposalsApp />);
  await screen.findByText('Idée 1');
  screen.getByRole('slider', { name: 'Ton envie pour « Idée 1 »' }).focus();
  await userEvent.keyboard('{End}{Enter}');
  await waitFor(() =>
    expect(useStore.getState().toasts.map(t => t.message)).toContain('Doucement : trop de réactions.'),
  );
  expect(screen.getByText('Ton envie ?')).toBeTruthy();
});

test('no proposition: the empty state offers « Nouvelle proposition », « CSV » is greyed with its reason', async () => {
  serve([]);
  render(<ProposalsApp />);
  await screen.findByText(/Aucune proposition dans ce salon pour l’instant/);
  expect(screen.getByText('Les propositions restent 30 jours.')).toBeTruthy();
  expect(screen.getByRole('button', { name: 'Nouvelle proposition' })).toBeTruthy();
  const csv = screen.getByRole('button', { name: /CSV/ });
  expect(csv.getAttribute('aria-disabled')).toBe('true');
  expect(csv.getAttribute('data-tip')).toBe('Rien à télécharger pour l’instant.');
  expect(screen.queryByText('Une idée à proposer ?')).toBeNull();
});

test('no room: the app says to join one', () => {
  useStore.setState({ room: null });
  render(<ProposalsApp />);
  expect(screen.getByText('Rejoins un salon pour voir ses propositions.')).toBeTruthy();
});

test('no server: what is shown stays, the crowns, « Modifier », « Supprimer » and « CSV » are greyed', async () => {
  serve([card(1, { author: 'lea', at: NOW - 2 * MIN })]);
  render(<ProposalsApp />);
  await screen.findByText('Idée 1');
  act(() => useStore.setState({ conn: 'reconnecting' }));
  expect(screen.getByText('Idée 1')).toBeTruthy();
  expect(screen.getByRole('slider', { name: 'Ton envie pour « Idée 1 »' }).getAttribute('aria-disabled')).toBe('true');
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Modifier' }).disabled).toBe(true);
  expect(screen.getByRole<HTMLButtonElement>('button', { name: 'Supprimer' }).disabled).toBe(true);
  const csv = screen.getByRole('button', { name: /CSV/ });
  expect(csv.getAttribute('aria-disabled')).toBe('true');
  expect(csv.getAttribute('data-tip')).toBe('Pas de connexion au serveur.');
});
