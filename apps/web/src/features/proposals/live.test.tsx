// @vitest-environment happy-dom
// The Propositions app live and read (openspec: add-proposals-app): the room's events (a new one on top, a rating in
// place, a removal), the red dot, the reader and its follow, the chat's request to read one, the delete confirmation.
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

vi.mock('../../app/net', () => import('./test-kit').then(m => m.fakeNet));

const { useStore } = await import('../../app/store');
const { useApps } = await import('../apps/store');
const { NO_APPS } = await import('../apps/model');
const { emitProposal } = await import('../../app/proposal-live');
const { DocReaderHost } = await import('../richtext/reader/DocReader');
const { closeReader } = await import('../richtext/reader/store');
const { openProposal } = await import('./open');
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
  closeReader();
  useProposals.getState().reset();
  useStore.setState({ room: null, account: null, conn: 'idle', toasts: [] });
});

const shown = () => [...document.querySelectorAll('.proposal-title')].map(t => t.textContent);

test('live: a new proposition comes on top, a rating changes the card in place', async () => {
  serve([card(2), card(1)]);
  render(<ProposalsApp />);
  await screen.findByText('Idée 2');
  expect(screen.getByText('2 propositions')).toBeTruthy();
  act(() => emitProposal({ type: 'added', card: card(9, { author: 'lea', at: NOW }) }));
  expect(shown()).toEqual(['Idée 9', 'Idée 2', 'Idée 1']);
  expect(screen.getByText('3 propositions')).toBeTruthy();
  act(() => emitProposal({ type: 'rated', id: 2, rating: rating(null, 5) }));
  expect(screen.getByText('5 avis')).toBeTruthy();
  act(() => emitProposal({ type: 'removed', id: 9 }));
  expect(shown()).toEqual(['Idée 2', 'Idée 1']);
  expect(screen.getByText('2 propositions')).toBeTruthy();
});

test('the red dot: another player’s new proposition while the app is not shown; not mine', async () => {
  serve([card(1)]);
  render(<ProposalsApp />);
  await screen.findByText('Idée 1');
  act(() => useApps.getState().launch('web')); // another app shown, this one open behind it
  act(() => emitProposal({ type: 'added', card: card(8, { author: 'lea' }) }));
  expect(useApps.getState().dots.proposals).toBeUndefined();
  act(() => emitProposal({ type: 'added', card: card(9, { author: 'max' }) }));
  expect(useApps.getState().dots.proposals).toBe(true);
});

test('the reader: « Lire » opens the whole proposition; it follows its rating and closes when it is removed', async () => {
  serve([card(1, { author: 'max' })]);
  render(
    <>
      <ProposalsApp />
      <DocReaderHost />
    </>,
  );
  await screen.findByText('Idée 1');
  await userEvent.click(screen.getByRole('button', { name: 'Lire : Idée 1' }));
  const reader = await screen.findByRole('dialog', { name: 'Proposition de Max : Idée 1' });
  expect(calls.at(-1)).toEqual(['proposal:get', { id: 1 }]);
  expect(within(reader).getByText('Proposition')).toBeTruthy();
  expect(within(reader).getByText('Ton envie ?')).toBeTruthy();
  expect(within(reader).queryByRole('button', { name: /Modifier/ })).toBeNull(); // not mine
  act(() => emitProposal({ type: 'rated', id: 1, rating: rating(null, 9) }));
  expect(within(reader).getByText('9 avis')).toBeTruthy();
  act(() => emitProposal({ type: 'removed', id: 1 }));
  await waitFor(() => expect(screen.queryByRole('dialog', { name: /Proposition de Max/ })).toBeNull());
  expect(useStore.getState().toasts.map(t => t.message)).toContain('Cette proposition n’est plus disponible.');
});

test('the chat’s line opens the app on the proposition, in the reader (one request: open)', async () => {
  serve([card(4, { author: 'lea', at: NOW - 3 * MIN })]);
  render(
    <>
      <ProposalsApp />
      <DocReaderHost />
    </>,
  );
  await screen.findByText('Idée 4');
  act(() => openProposal(4));
  const reader = await screen.findByRole('dialog', { name: 'Proposition de Léa : Idée 4' });
  expect(within(reader).getByRole('button', { name: 'Modifier · encore 12 min' })).toBeTruthy(); // mine, within 15 min
  expect(within(reader).getByRole('button', { name: 'Supprimer' })).toBeTruthy();
});

test('« Supprimer » asks first, says what goes, then deletes', async () => {
  serve([card(1, { author: 'lea', at: NOW - 4 * MIN, rating: rating(9, 3) })]);
  handlers.set('proposal:delete', () => ({ ok: true, value: null }));
  render(<ProposalsApp />);
  await screen.findByText('Idée 1');
  await userEvent.click(screen.getByRole('button', { name: 'Supprimer' }));
  const ask = screen.getByRole('alertdialog', { name: 'Supprimer ta proposition ?' });
  expect(ask.textContent).toContain(
    '« Idée 1 » disparaît pour tout le monde, avec ses 3 avis. Possible encore 11 min.',
  );
  await userEvent.click(within(ask).getByRole('button', { name: 'Supprimer' }));
  await waitFor(() => expect(calls.at(-1)).toEqual(['proposal:delete', { id: 1 }]));
  expect(useStore.getState().toasts.map(t => t.message)).toContain('Proposition supprimée.');
});
