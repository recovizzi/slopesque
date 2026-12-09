// @vitest-environment happy-dom
// The Paquets de cartes app (openspec: add-decks-app): Classique first, my creations as piles, the counter and the
// limit, a new set created and opened, a deletion asked first; the host's lists in « Partie » and the others' reading.
import type { DeckView, RoomDeckView } from '@slopesque/shared';
import { render, screen, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { beforeEach, describe, expect, test, vi } from 'vitest';

const calls: [string, unknown][] = [];
let mine: DeckView[] = [],
  room: RoomDeckView[] = [];
vi.mock('../../app/net', () => ({
  request: (name: string, body: unknown) => {
    calls.push([name, body]);
    if (name === 'deck:list') return Promise.resolve({ ok: true, value: mine });
    if (name === 'deck:list-room') return Promise.resolve({ ok: true, value: room });
    if (name === 'deck:create') {
      const b = body as { name: string; kind: DeckView['kind'] };
      return Promise.resolve({ ok: true, value: deck('new', b.name, b.kind) });
    }
    return Promise.resolve({ ok: true, value: null });
  },
  postMedia: () => Promise.resolve({ ok: false, error: 'non' }),
}));
// The back editor fetches a stored card's large version: no server here, so the picture is « indisponible »
// (what a refused connection came to, with the network's own error on the console).
vi.stubGlobal('fetch', () => Promise.reject(new Error('offline')));
vi.stubGlobal(
  'ResizeObserver',
  class {
    observe() {}
    disconnect() {}
  },
);

const { useStore } = await import('../../app/store');
const { useDecks } = await import('./store');
const { DecksApp } = await import('./DecksApp');
const { DeckChoices, DeckInfo } = await import('./DeckChoices');

const pic = { src: '/media/p', still: null, mediaId: 'p', large: '/media/p/full', animated: false, bytes: 5000 };
function deck(id: string, name: string, kind: DeckView['kind'] = 'trumps', n = 3): DeckView {
  const cards =
    kind === 'bots'
      ? {}
      : Object.fromEntries(Array.from({ length: kind === 'back' ? 1 : n }, (_, i) => [String(i), pic]));
  const names =
    kind === 'bots'
      ? ['Barbe-Noire', 'Jack', 'Morgan', 'Anne', 'Kidd', 'Drake', 'Flint', 'Silver', 'Read', 'Teach']
      : null;
  return { id, kind, name, bordered: true, mirrored: false, cards, names, createdAt: 1, updatedAt: 1 };
}

beforeEach(() => {
  calls.length = 0;
  useDecks.setState({ list: null, error: '' });
  useStore.setState({ conn: 'ok', account: { id: 'me', name: 'Hugo' } as never });
});

describe('the app', () => {
  test('Classique first, my sets, the counter; a new set created and opened', async () => {
    mine = [deck('a', 'Ciel', 'trumps', 22), deck('b', 'Néons', 'trumps', 14), deck('c', 'Nuit', 'back')];
    render(<DecksApp />);
    expect(await screen.findByRole('button', { name: 'Classique, le jeu de Slopesque (par défaut)' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Néons, 14 cartes sur 22 illustrées' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /Nuit/ })).toBeNull(); // the backs' tab
    expect(screen.getByText('3/10')).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Nouveau jeu' }));
    expect(calls).toContainEqual(['deck:create', { kind: 'trumps', name: 'Atouts de Hugo', back: null, names: null }]);
    expect(await screen.findByRole('textbox', { name: 'Nom du jeu' })).toHaveProperty('value', 'Atouts de Hugo');
  });
  test('ten creations: 10/10, « Nouveau jeu » greyed, the alert', async () => {
    mine = Array.from({ length: 10 }, (_, i) => deck(String(i), `Jeu ${i}`));
    render(<DecksApp />);
    expect(await screen.findByText('10/10')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Nouveau jeu' })).toHaveProperty('disabled', true);
    expect(screen.getByText(/^Dix créations sur dix/)).toBeTruthy();
  });
  test('none yet: the dotted card, what to do', async () => {
    mine = [];
    render(<DecksApp />);
    expect(await screen.findByRole('button', { name: 'Nouveau jeu d’atouts' })).toBeTruthy();
    expect(screen.getByText(/^Habille les 21 atouts/)).toBeTruthy();
  });
  test('the robots’ names: Classique and my sets as three pills, their first three names', async () => {
    mine = [deck('p', 'Pirates', 'bots')];
    render(<DecksApp />);
    await userEvent.click(await screen.findByRole('tab', { name: /Noms de robots/ }));
    const classic = screen.getByRole('button', { name: 'Classique, les robots de Slopesque (par défaut)' });
    expect([...classic.querySelectorAll('.seat-name')].map(n => n.textContent)).toEqual([
      'Pixel',
      'Biscotte',
      'Boulon',
    ]);
    const mine1 = screen.getByRole('button', { name: 'Pirates : Barbe-Noire, Jack, Morgan…' });
    expect(within(mine1).getAllByRole('img', { name: 'Robot' })).toHaveLength(3);
    await userEvent.click(screen.getByRole('button', { name: 'Nouveau jeu' }));
    expect(await screen.findAllByRole('textbox', { name: /^Nom du robot/ })).toHaveLength(10);
    expect(screen.getByRole('textbox', { name: 'Nom du jeu' })).toHaveProperty('value', 'Robots de Hugo');
  });
  test('a creation opened, then left: its tab still shown, its head the same as every editor’s', async () => {
    mine = [deck('n', 'Nuit', 'back'), deck('p', 'Pirates', 'bots')];
    render(<DecksApp />);
    await userEvent.click(await screen.findByRole('tab', { name: /Dos de cartes/ }));
    (await screen.findByRole('button', { name: 'Nuit' })).focus();
    await userEvent.keyboard('{Enter}');
    expect(screen.getByRole('textbox', { name: 'Nom du dos' })).toHaveProperty('value', 'Nuit');
    expect(screen.getByRole('button', { name: 'Dupliquer ce dos' })).toBeTruthy();
    await userEvent.click(screen.getByRole('button', { name: 'Mes dos de cartes' }));
    expect(screen.getByRole('tab', { name: /Dos de cartes/ }).getAttribute('aria-selected')).toBe('true');
    expect(screen.getByRole('button', { name: 'Nuit' })).toBeTruthy();
  });
  test('a set deleted after its confirmation', async () => {
    mine = [deck('a', 'Ciel')];
    render(<DecksApp />);
    (await screen.findByRole('button', { name: 'Ciel, 3 cartes sur 22 illustrées' })).focus();
    await userEvent.keyboard('{Enter}');
    await userEvent.click(screen.getByRole('button', { name: 'Supprimer ce jeu' }));
    const dialog = screen.getByRole('alertdialog');
    expect(within(dialog).getByText(/Ses 3 images sont effacées/)).toBeTruthy();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Supprimer' }));
    expect(calls).toContainEqual(['deck:remove', { id: 'a' }]);
  });
});

describe('« Apparence des cartes »', () => {
  const member = (id: string, name: string, hue: number) => ({ id, name, hue }) as never;
  beforeEach(() => {
    room = [
      { ...deck('j', 'Jardin'), owner: 'lea' },
      { ...deck('n', 'Nuit', 'back'), owner: 'me' },
      { ...deck('p', 'Pirates', 'bots'), owner: 'lea' },
    ];
    useStore.setState({
      room: {
        members: [member('me', 'Hugo', 4), member('lea', 'Léa', 222)],
        cards: { settings: { look: { trumps: 'j', back: null } } },
      } as never,
    });
  });
  test('the host: the chosen set with its creator, Classique and the others in the list', async () => {
    render(<DeckChoices game="tarot" host />);
    const trumps = await screen.findByRole('button', { name: 'Atouts : Jardin, de Léa : 3 cartes sur 22 illustrées' });
    await userEvent.click(trumps);
    const list = screen.getByRole('listbox', { name: 'Atouts' });
    expect(
      within(list)
        .getAllByRole('option')
        .map(o => o.getAttribute('aria-label')),
    ).toEqual(['Classique', 'Jardin, de Léa : 3 cartes sur 22 illustrées']);
    await userEvent.click(within(list).getByRole('option', { name: 'Classique' }));
    expect(calls).toContainEqual(['cards:set-look', { kind: 'trumps', deck: null }]);
    expect(screen.getByRole('button', { name: 'Dos des cartes : Classique' })).toBeTruthy();
  });
  test('the host: the robots’ names, Classique first, a set’s ten names in its option', async () => {
    render(<DeckChoices game="holdem" host />);
    await userEvent.click(await screen.findByRole('button', { name: /^Noms des robots : Classique/ }));
    const list = screen.getByRole('listbox', { name: 'Noms des robots' });
    const options = within(list).getAllByRole('option');
    expect(options.map(o => o.getAttribute('aria-label'))).toEqual([
      'Classique : les robots de Slopesque',
      'Pirates, de Léa : Barbe-Noire, Jack, Morgan, Anne, Kidd, Drake, Flint, Silver, Read, Teach',
    ]);
    expect(within(options[1]!).getByText('Léa')).toBeTruthy();
    expect(within(options[1]!).getAllByText('Teach').length).toBeGreaterThan(0);
    await userEvent.click(options[1]!);
    expect(calls).toContainEqual(['cards:set-look', { kind: 'bots', deck: 'p' }]);
  });
  test('the others: the choice read only', async () => {
    render(<DeckInfo game="tarot" />);
    expect(await screen.findByText('Jardin')).toBeTruthy();
    expect(screen.getByText('Léa')).toBeTruthy();
  });
});
