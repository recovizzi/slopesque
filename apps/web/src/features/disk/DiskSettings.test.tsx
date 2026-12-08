// @vitest-environment happy-dom
// The host's Demi-disque settings: a change made during a round says it waits; a refusal is an alert, not that note.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test, vi } from 'vitest';
import { useStore } from '../../app/store';
import { account, roomState } from '../../testing/room';
import { DiskSettings } from './DiskSettings';

const net = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('../../app/net', () => net);

beforeEach(() => {
  net.request.mockReset();
  useStore.setState({ account: account({ id: 'hugo' }), room: roomState({ me: 'hugo', hostId: 'hugo' }) });
});

test('a change that waits for the round is a pending note', async () => {
  net.request.mockResolvedValue({ ok: true, value: 'pending' });
  render(<DiskSettings />);
  await userEvent.setup().click(screen.getByRole('button', { name: 'Enregistrer' }));
  expect((await screen.findByText('Appliqué à la fin du placement en cours.')).getAttribute('role')).toBeNull();
});

test('a refused change is said as an alert, and a later accepted one clears it', async () => {
  const user = userEvent.setup();
  net.request.mockResolvedValueOnce({ ok: false, error: 'Réservé à l’hôte.' });
  render(<DiskSettings />);
  await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
  expect((await screen.findByRole('alert')).textContent).toBe('Réservé à l’hôte.');
  net.request.mockResolvedValueOnce({ ok: true, value: 'applied' });
  await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
  await vi.waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
});
