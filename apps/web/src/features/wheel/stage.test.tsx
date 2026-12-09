// @vitest-environment happy-dom
// The Roulette's stage (openspec: roulette-activity): the host builds the wheel and launches it, the others watch it
// being built; the draw's result and who may spin again or edit; the server's refusal said under the actions.
import type { RoomState } from '@slopesque/shared';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test, vi } from 'vitest';
import { useStore } from '../../app/store';
import { account, member, roomState } from '../../testing/room';
import { WheelStage } from './WheelStage';

const net = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('../../app/net', () => net);

const ITEMS = [
  { label: 'Pizza', weight: '' },
  { label: 'Sushi', weight: '' },
];
const SPIN = { items: ITEMS, shares: [50, 50], angle: 200, winner: 1, at: 0, startAngle: 0 };

function seat(me: string, wheel: Partial<RoomState['wheel']> = {}) {
  useStore.setState({
    account: account({ id: me }),
    room: roomState({
      me,
      host: 'hugo',
      members: [member({ id: 'lea', name: 'Léa' }), member({ id: 'hugo', name: 'Hugo' })],
      activity: { activity: 'wheel' },
      wheel: { phase: 'writing', items: ITEMS, spin: null, needle: 0, round: 1, ...wheel },
    }),
  });
}

beforeEach(() => {
  net.request.mockReset().mockResolvedValue({ ok: true, value: null });
});

test('the host builds: the head says the draw and the host, « Lancer la roue » spins, an edit is sent at once', async () => {
  const user = userEvent.setup();
  seat('hugo');
  render(<WheelStage />);
  expect(screen.getByText('Tirage 1 · hôte Hugo')).toBeTruthy();
  expect(screen.getByText('Les autres joueurs voient la roue se construire.')).toBeTruthy();
  const label = screen.getAllByRole('textbox')[0]!;
  await user.clear(label);
  await user.type(label, 'P');
  expect(net.request).toHaveBeenLastCalledWith('wheel:set-items', {
    items: [
      { label: 'P', weight: '' },
      { label: 'Sushi', weight: '' },
    ],
  });
  expect(screen.getAllByRole('textbox')[0]).toHaveProperty('value', 'P'); // my edit shown before the server answers
  await user.click(screen.getByRole('button', { name: 'Lancer la roue' }));
  expect(net.request).toHaveBeenLastCalledWith('wheel:spin');
});

test('a wheel that cannot be launched (an empty proposition) disables « Lancer la roue »', () => {
  seat('hugo', { items: [{ label: '', weight: '' }, ...ITEMS.slice(0, 1)] });
  render(<WheelStage />);
  expect((screen.getByRole('button', { name: 'Lancer la roue' }) as HTMLButtonElement).disabled).toBe(true);
});

test('the others watch: the host builds, no editor, no button', () => {
  seat('lea');
  render(<WheelStage />);
  expect(screen.getByText('Hugo construit la roue…')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Lancer la roue' })).toBeNull();
  expect(screen.queryByRole('textbox')).toBeNull();
  expect(screen.getAllByText('Pizza')).toHaveLength(2); // the wheel and its legend
});

test('spinning: the wheel turns', () => {
  seat('lea', { phase: 'spinning', spin: SPIN });
  render(<WheelStage />);
  expect(screen.getByText('La roue tourne…')).toBeTruthy();
});

test('the result: the winner and its chances; the host may spin again or edit, the others wait', async () => {
  const user = userEvent.setup();
  seat('hugo', { phase: 'result', spin: SPIN });
  const { unmount } = render(<WheelStage />);
  expect(screen.getByText('« Sushi »')).toBeTruthy();
  expect(screen.getByText('50 % de chances · aiguille arrêtée à 200°')).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Relancer' }));
  expect(net.request).toHaveBeenLastCalledWith('wheel:spin');
  await user.click(screen.getByRole('button', { name: 'Modifier la roue' }));
  expect(net.request).toHaveBeenLastCalledWith('wheel:continue');
  unmount();
  seat('lea', { phase: 'result', spin: SPIN });
  render(<WheelStage />);
  expect(screen.getByText('Hugo prépare le prochain tirage…')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Relancer' })).toBeNull();
});

test('a refused spin is said under the actions', async () => {
  const user = userEvent.setup();
  net.request.mockResolvedValue({ ok: false, error: 'Il faut deux propositions.' });
  seat('hugo');
  render(<WheelStage />);
  await user.click(screen.getByRole('button', { name: 'Lancer la roue' }));
  expect(await screen.findByText('Il faut deux propositions.')).toBeTruthy();
});

test('a refused edit while building and a refused « Modifier la roue » are said under the actions', async () => {
  const user = userEvent.setup();
  net.request.mockResolvedValue({ ok: false, error: 'Roue refusée.' });
  seat('hugo');
  const { unmount } = render(<WheelStage />);
  await user.type(screen.getAllByRole('textbox')[0]!, 'x');
  expect(await screen.findByText('Roue refusée.')).toBeTruthy();
  unmount();
  net.request.mockResolvedValue({ ok: false, error: 'Plus de modification.' });
  seat('hugo', { phase: 'result', spin: SPIN });
  render(<WheelStage />);
  await user.click(screen.getByRole('button', { name: 'Modifier la roue' }));
  expect(await screen.findByText('Plus de modification.')).toBeTruthy();
});
