// @vitest-environment happy-dom
// Partie for the card games: the common settings, then the game's own from its folder; the others read them in the
// order each game gives.
import { cardsChoice, type CardGameKey } from '@slopesque/shared';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test, vi } from 'vitest';
import { useStore } from '../../../app/store';
import { account, roomState } from '../../../testing/room';
import { cardsRows, CardsSettings } from './CardsSettings';

const net = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('../../../app/net', () => net);
vi.mock('../../decks/DeckChoices', () => ({ DeckChoices: () => null }));

const room = (game: CardGameKey) => roomState({ me: 'hugo', host: 'hugo', activity: cardsChoice(game) });

beforeEach(() => {
  net.request.mockReset();
  net.request.mockResolvedValue({ ok: true });
  useStore.setState({ account: account({ id: 'hugo' }), room: room('tarot') });
});

test("the Tarot's own settings after the common ones; a level chosen is sent as the robots' level", async () => {
  render(<CardsSettings />);
  expect(screen.getAllByRole('combobox')).toHaveLength(4); // Jeu, Joueurs, Distribution, Niveau des robots
  expect(screen.getByRole('checkbox', { name: 'Revoir les plis gagnés (au survol)' })).toBeTruthy();
  await userEvent.setup().selectOptions(screen.getByLabelText('Niveau des robots'), 'fort');
  expect(net.request).toHaveBeenCalledWith('cards:set-bots', { level: 'fort' });
});

test('« Revoir les plis gagnés » refused: the reason is said, as for every setting', async () => {
  const fail = vi.fn();
  useStore.setState({ fail });
  net.request.mockResolvedValueOnce({ ok: false, error: "Seul l'hôte change les réglages." });
  render(<CardsSettings />);
  await userEvent.setup().click(screen.getByRole('checkbox', { name: 'Revoir les plis gagnés (au survol)' }));
  expect(net.request).toHaveBeenCalledWith('tarot:set-tricks-visible', { visible: true });
  await vi.waitFor(() => expect(fail).toHaveBeenCalledWith("Seul l'hôte change les réglages."));
});

test('the Trou du cul has none of its own', () => {
  useStore.setState({ room: room('tdc') });
  render(<CardsSettings />);
  expect(screen.getAllByRole('combobox')).toHaveLength(2);
  expect(screen.queryByRole('checkbox')).toBeNull();
});

test('the others read each game in its own order', () => {
  const labels = (game: CardGameKey) => cardsRows(room(game)).map(r => r[0]);
  expect(labels('tdc')).toEqual(['Jeu', 'Joueurs']);
  expect(labels('tarot')).toEqual(['Jeu', 'Joueurs', 'Revoir les plis gagnés', 'Niveau des robots', 'Distribution']);
  expect(labels('coinche')).toEqual(['Jeu', 'Joueurs', 'Distribution', 'Objectif', 'Niveau des robots']);
  expect(labels('holdem')).toEqual(['Jeu', 'Joueurs', 'Tapis de départ', 'Montée des blindes', 'Niveau des robots']);
});
