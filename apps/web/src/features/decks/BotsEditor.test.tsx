// @vitest-environment happy-dom
// A set of robots' names (openspec: add-decks-app, « Un jeu de noms de robots »): ten robot pills pre-filled with
// Slopesque's names, a name edited on its pill, the faults said under the pill and saving greyed until none is left
// (empty, twins — case and spaces aside), the rows moved at the keyboard as a poll's choices, the names sent cleaned.
import { BotNames } from '@slopesque/engines';
import type { DeckView } from '@slopesque/shared';
import { cleanup, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';

const calls: [string, unknown][] = [];
vi.mock('../../app/net', () => ({
  request: (name: string, body: unknown) => {
    calls.push([name, body]);
    const b = body as { names?: string[] };
    return Promise.resolve({ ok: true, value: set(b.names ?? [...BotNames.DEFAULTS]) });
  },
}));

const { BotsEditor } = await import('./BotsEditor');
const set = (names: string[]): DeckView => ({
  id: 'p',
  kind: 'bots',
  name: 'Pirates',
  edge: true,
  mirror: false,
  cards: {},
  names,
  createdAt: 1,
  updatedAt: 1,
});
const fields = () => screen.getAllByRole<HTMLInputElement>('textbox', { name: /^Nom du robot/ });

beforeEach(() => void (calls.length = 0));
afterEach(cleanup);

describe('a set of robots’ names', () => {
  test('a new set: Slopesque’s ten names on robot pills; created as they are', async () => {
    const back = vi.fn();
    render(<BotsEditor design={null} full={false} name="Robots de Hugo" onBack={back} onDelete={() => {}} />);
    expect(fields().map(f => f.value)).toEqual([...BotNames.DEFAULTS]);
    expect(screen.getAllByRole('img', { name: 'Robot' })).toHaveLength(10);
    await userEvent.click(screen.getByRole('button', { name: 'Créer le jeu' }));
    expect(calls).toContainEqual([
      'decks:create',
      { kind: 'bots', name: 'Robots de Hugo', back: null, names: [...BotNames.DEFAULTS] },
    ]);
    expect(back).toHaveBeenCalled();
  });

  test('a twin and an empty name: said under their pill, saving greyed until fixed', async () => {
    render(<BotsEditor design={null} full={false} name="Robots de Hugo" onBack={() => {}} onDelete={() => {}} />);
    const create = screen.getByRole('button', { name: 'Créer le jeu' });
    await userEvent.clear(fields()[4]!);
    await userEvent.type(fields()[4]!, ' pixel ');
    expect(fields()[4]!.getAttribute('aria-invalid')).toBe('true');
    expect(screen.getByText('Déjà pris plus haut')).toBeTruthy();
    expect(create).toHaveProperty('disabled', true);
    await userEvent.clear(fields()[0]!);
    expect(screen.getByText('Un nom, s’il te plaît')).toBeTruthy();
    expect(screen.getByText('2 noms à corriger pour enregistrer.')).toBeTruthy();
    await userEvent.type(fields()[0]!, 'Capitaine');
    await userEvent.clear(fields()[4]!);
    await userEvent.type(fields()[4]!, '  Jack   le  Borgne');
    expect(screen.queryByText('Déjà pris plus haut')).toBeNull();
    expect(create).toHaveProperty('disabled', false);
    await userEvent.click(create);
    const sent = calls.find(c => c[0] === 'decks:create')![1] as { names: string[] };
    expect(sent.names[0]).toBe('Capitaine');
    expect(sent.names[4]).toBe('Jack le Borgne'); // cleaned
  });

  test('a name is 14 characters at most, the spaces around left aside', async () => {
    render(<BotsEditor design={null} full={false} name="R" onBack={() => {}} onDelete={() => {}} />);
    await userEvent.clear(fields()[0]!);
    await userEvent.type(fields()[0]!, 'Capitaine Crochet');
    expect(screen.getByText('14 caractères au plus')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Créer le jeu' })).toHaveProperty('disabled', true);
    await userEvent.clear(fields()[0]!);
    await userEvent.type(fields()[0]!, '   Capitaine Hook  ');
    expect(screen.queryByText('14 caractères au plus')).toBeNull();
  });

  test('a saved set: rows moved at the keyboard (↑ on the grip), saved in their new order', async () => {
    const names = ['Barbe-Noire', 'Jack', 'Morgan', 'Anne', 'Kidd', 'Drake', 'Flint', 'Silver', 'Read', 'Teach'];
    render(<BotsEditor design={set(names)} full={false} name="" onBack={() => {}} onDelete={() => {}} />);
    const save = screen.getByRole('button', { name: 'Enregistrer' });
    expect(save).toHaveProperty('disabled', true); // nothing changed
    const grips = screen.getAllByRole('button', { name: 'Déplacer le nom' });
    grips[9]!.focus();
    await userEvent.keyboard('{ArrowUp}');
    expect(
      fields()
        .map(f => f.value)
        .slice(7),
    ).toEqual(['Silver', 'Teach', 'Read']);
    expect(screen.getByText('Nom 9 sur 10')).toBeTruthy();
    await userEvent.click(save);
    expect(calls).toContainEqual(['decks:names', { id: 'p', names: [...names.slice(0, 8), 'Teach', 'Read'] }]);
  });
});
