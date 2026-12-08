// @vitest-environment happy-dom
// My rooms' components (openspec: game-session): the list (the current room marked, join, add, create, rename,
// remove with a confirmation), the windows' checks before saving, the page of a room that can't be entered, and the
// server's address field.
import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { useStore } from '../../app/store';
import { account } from '../../testing/room';
import { RoomList } from './RoomList';
import { RoomPage } from './RoomPage';
import { ServerField } from '../account/ServerField';

const net = vi.hoisted(() => ({ join: vi.fn(), request: vi.fn() }));
vi.mock('../../app/net', () => net);
vi.mock('../../app/room-session', () => ({ join: net.join }));

const ROOMS = [
  { key: 'ABCD-EFGH', name: 'Les amis', pending: false },
  { key: 'JKMN-PQRS', name: '', pending: true },
];

beforeEach(() => {
  net.join.mockReset().mockResolvedValue(undefined);
  net.request.mockReset().mockResolvedValue({ ok: true, value: null });
  useStore.setState({
    account: account({ rooms: ROOMS }),
    roomStatus: 'ok',
    device: { ...useStore.getState().device, roomKey: 'ABCD-EFGH', server: 'http://s.test' },
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
});

test('the list: the current room marked, the other joined, a pending one said, a key as the name of an unnamed room', async () => {
  const user = userEvent.setup();
  render(<RoomList />);
  const rows = screen.getAllByRole('listitem');
  expect(within(rows[0]!).getByText('Actuel')).toBeTruthy();
  expect(within(rows[0]!).queryByRole('button', { name: 'Rejoindre' })).toBeNull();
  expect(within(rows[1]!).getByText('En attente')).toBeTruthy();
  expect(within(rows[1]!).getByTitle('JKMN-PQRS')).toBeTruthy(); // no name: its key
  await user.click(within(rows[1]!).getByRole('button', { name: 'Rejoindre' }));
  expect(net.join).toHaveBeenCalledWith('JKMN-PQRS');
});

test('the current room that could not be entered offers « Réessayer »', async () => {
  const user = userEvent.setup();
  act(() => useStore.setState({ roomStatus: 'offline' }));
  render(<RoomList />);
  await user.click(screen.getByRole('button', { name: 'Réessayer' }));
  expect(net.join).toHaveBeenCalledWith('ABCD-EFGH');
});

test('no room: the way to add one is said', () => {
  act(() => useStore.setState({ account: account({ rooms: [] }) }));
  render(<RoomList />);
  expect(screen.getByText('Aucun salon : ajoute une clé, ou crée un salon.')).toBeTruthy();
});

test('« + Ajouter »: a bad key, a known one and an unknown one are said; a good one is checked, then saved', async () => {
  const user = userEvent.setup();
  render(<RoomList />);
  await user.click(screen.getByRole('button', { name: '+ Ajouter' }));
  const win = screen.getByRole('dialog', { name: 'Ajouter un salon' });
  const key = within(win).getByRole('textbox', { name: 'Clé du salon' });
  const add = () => user.click(within(win).getByRole('button', { name: 'Ajouter' }));
  await user.type(key, 'oops');
  await add();
  expect(await within(win).findByText(/Une clé a la forme XXXX-XXXX/)).toBeTruthy();
  await user.clear(key);
  await user.type(key, 'abcdefgh');
  await add();
  expect(await within(win).findByText('Déjà dans ta liste : Les amis.')).toBeTruthy();
  expect(net.request).not.toHaveBeenCalled();
  await user.clear(key);
  await user.type(key, 'tuvw-xyz2');
  net.request.mockResolvedValueOnce({ ok: true, value: 'unknown' });
  await add();
  expect(await within(win).findByText(/Salon inconnu/)).toBeTruthy();
  net.request.mockResolvedValueOnce({ ok: true, value: 'exists' });
  await add();
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(net.request).toHaveBeenCalledWith('room:check', { key: 'TUVW-XYZ2' });
  expect(net.request).toHaveBeenLastCalledWith('account:set-rooms', {
    rooms: [...ROOMS, { key: 'TUVW-XYZ2', name: '', pending: false }],
  });
  expect(useStore.getState().account!.rooms).toHaveLength(3);
});

test('an unreachable server while adding says which address did not answer', async () => {
  const user = userEvent.setup();
  net.request.mockResolvedValueOnce({ ok: false, error: 'x' });
  render(<RoomList />);
  await user.click(screen.getByRole('button', { name: '+ Ajouter' }));
  const win = screen.getByRole('dialog');
  await user.type(within(win).getByRole('textbox', { name: 'Clé du salon' }), 'tuvw-xyz2');
  await user.click(within(win).getByRole('button', { name: 'Ajouter' }));
  expect(await within(win).findByText(/aucune réponse de http:\/\/s\.test/)).toBeTruthy();
});

test('« Créer »: a fresh key, saved as pending, the room joined', async () => {
  const user = userEvent.setup();
  render(<RoomList />);
  await user.click(screen.getByRole('button', { name: 'Créer' }));
  const win = screen.getByRole('dialog', { name: 'Créer un salon' });
  await user.type(within(win).getByRole('textbox', { name: /Nom/ }), 'Jeudi');
  await user.click(within(win).getByRole('button', { name: 'Créer' }));
  await waitFor(() => expect(net.join).toHaveBeenCalledTimes(1));
  const created = useStore.getState().account!.rooms.at(-1)!;
  expect(created).toMatchObject({ name: 'Jeudi', pending: true });
  expect(net.join).toHaveBeenCalledWith(created.key);
});

test('ticking one room renames it; ticking two only allows « Retirer », confirmed first', async () => {
  const user = userEvent.setup();
  render(<RoomList />);
  await user.click(screen.getByRole('checkbox', { name: 'Sélectionner Les amis' }));
  await user.click(screen.getByRole('button', { name: 'Renommer' }));
  const win = screen.getByRole('dialog', { name: 'Renommer le salon' });
  const name = within(win).getByRole('textbox');
  await user.clear(name);
  await user.type(name, 'Les copains');
  await user.click(within(win).getByRole('button', { name: 'Enregistrer' }));
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  expect(useStore.getState().account!.rooms[0]!.name).toBe('Les copains');

  await user.click(screen.getByRole('checkbox', { name: 'Sélectionner Les copains' }));
  await user.click(screen.getByRole('checkbox', { name: 'Sélectionner JKMN-PQRS' }));
  expect(screen.getByText('2 sélectionnés')).toBeTruthy();
  expect((screen.getByRole('button', { name: 'Renommer' }) as HTMLButtonElement).disabled).toBe(true);
  await user.click(screen.getByRole('button', { name: 'Retirer' }));
  const ask = screen.getByRole('alertdialog', { name: 'Retirer 2 salons de ta liste ?' });
  await user.click(within(ask).getByRole('button', { name: 'Annuler' }));
  expect(useStore.getState().account!.rooms).toHaveLength(2);
  expect(screen.queryByText('2 sélectionnés')).toBeNull(); // the choice is dropped with the window
  await user.click(screen.getByRole('checkbox', { name: 'Sélectionner Les copains' }));
  await user.click(screen.getByRole('checkbox', { name: 'Sélectionner JKMN-PQRS' }));
  await user.click(screen.getByRole('button', { name: 'Retirer' }));
  await user.click(within(screen.getByRole('alertdialog')).getByRole('button', { name: 'Retirer' }));
  await waitFor(() => expect(useStore.getState().account!.rooms).toEqual([]));
  expect(net.request).toHaveBeenLastCalledWith('account:set-rooms', { rooms: [] });
});

test('the page of a room that cannot be entered: connecting, none, pending (retry says nothing changed), the way out', async () => {
  const user = userEvent.setup();
  const onList = vi.fn();
  const { rerender } = render(<RoomPage status="loading" onList={onList} />);
  expect(screen.getByText(/Connexion au salon Les amis…/)).toBeTruthy();
  rerender(<RoomPage status="none" onList={onList} />);
  await user.click(screen.getByRole('button', { name: 'Choisir un salon' }));
  expect(onList).toHaveBeenCalledTimes(1);
  act(() => useStore.setState({ roomStatus: 'pending' }));
  rerender(<RoomPage status="pending" onList={onList} />);
  expect(screen.getByText('Salon en attente de création')).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Réessayer' }));
  expect(net.join).toHaveBeenCalledWith('ABCD-EFGH', true);
  expect(await screen.findByText(/Toujours pas créé/)).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Choisir un autre salon' }));
  expect(onList).toHaveBeenCalledTimes(2);
  rerender(<RoomPage status="offline" onList={onList} />);
  expect(screen.getByText('Serveur injoignable')).toBeTruthy();
  expect(screen.queryByRole('button', { name: /Copier la clé/ })).toBeNull(); // no key to show
});

test('a retry that gets the room in clears its « pending » mark from my list', async () => {
  const user = userEvent.setup();
  act(() => useStore.setState({ device: { ...useStore.getState().device, roomKey: 'JKMN-PQRS' } }));
  net.join.mockImplementation(async () => useStore.setState({ roomStatus: 'ok' }));
  render(<RoomPage status="pending" onList={() => {}} />);
  await user.click(screen.getByRole('button', { name: 'Réessayer' }));
  await waitFor(() => expect(useStore.getState().account!.rooms[1]!.pending).toBe(false));
});

test('the server field: checks /api/health, keeps the address, says when nothing answers, refuses a non-URL', async () => {
  const user = userEvent.setup();
  const fetchMock = vi.fn().mockResolvedValueOnce({ ok: true }).mockRejectedValueOnce(new Error('down'));
  vi.stubGlobal('fetch', fetchMock);
  const onSaved = vi.fn();
  render(<ServerField onSaved={onSaved} />);
  const field = screen.getByRole('textbox');
  await user.clear(field);
  await user.type(field, 'http://jeux.test/');
  await user.click(screen.getByRole('button', { name: 'Vérifier' }));
  expect(await screen.findByText('Serveur joignable ✓')).toBeTruthy();
  expect(fetchMock).toHaveBeenCalledWith('http://jeux.test/api/health', expect.anything());
  expect(useStore.getState().device.server).toBe('http://jeux.test');
  expect(onSaved).toHaveBeenCalledTimes(1);
  await user.click(screen.getByRole('button', { name: 'Vérifier' }));
  expect(await screen.findByText(/Aucune réponse de http:\/\/jeux\.test\//)).toBeTruthy();
  expect(onSaved).toHaveBeenCalledTimes(1);
  await user.clear(field);
  await user.type(field, 'pas une adresse');
  await user.click(screen.getByRole('button', { name: 'Vérifier' }));
  expect(await screen.findByText(/Aucune réponse de pas une adresse/)).toBeTruthy();
  expect(fetchMock).toHaveBeenCalledTimes(2);
});
