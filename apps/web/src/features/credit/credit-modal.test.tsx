// @vitest-environment happy-dom
// The /credit-social window (openspec: chat-activity, Crédit social): the players and their credit, one chosen (never
// oneself), the amount typed, − and + sent to the server, the server's refusal said, the window closed on success.
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test, vi } from 'vitest';
import { useStore } from '../../app/store';
import { account, member } from '../../testing/room';
import { CreditModal } from './CreditModal';

const net = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('../../app/net', () => net);

const MEMBERS = [member({ id: 'lea', name: 'Léa', credit: 5 }), member({ id: 'hugo', name: 'Hugo', credit: -3 })];

beforeEach(() => {
  net.request.mockReset().mockResolvedValue({ ok: true, value: null });
  useStore.setState({ account: account({ id: 'lea', name: 'Léa' }) });
});

const take = () => screen.getByRole('button', { name: /^−/ }) as HTMLButtonElement;
const give = () => screen.getByRole('button', { name: /^\+/ }) as HTMLButtonElement;

test('nobody chosen: the buttons wait and the list is asked; I cannot choose myself', async () => {
  const user = userEvent.setup();
  render(<CreditModal members={MEMBERS} onClose={() => {}} />);
  expect(screen.getByText('Choisis un joueur dans la liste.')).toBeTruthy();
  expect(take().disabled).toBe(true);
  expect(give().disabled).toBe(true);
  const rows = screen.getAllByRole('button', { pressed: false });
  const mine = rows.find(r => within(r).queryByText('(toi)') || r.textContent?.includes('Toi'))!;
  expect((mine as HTMLButtonElement).disabled).toBe(true);
  await user.click(screen.getByRole('button', { name: /Hugo/ }));
  expect(screen.getByText(/Hugo : .*, puis .* avec −, ou .* avec \+\./)).toBeTruthy();
  expect(give().title).toBe('Accorder 10 à Hugo');
  expect(take().title).toBe('Retirer 10 à Hugo');
});

test('a chosen player and an amount: « + » sends the delta and closes; « − » sends it negated', async () => {
  const user = userEvent.setup();
  const onClose = vi.fn();
  render(<CreditModal members={MEMBERS} initial="hugo" onClose={onClose} />);
  const amount = screen.getByRole('textbox', { name: 'Valeur' });
  await user.clear(amount);
  await user.type(amount, '25');
  await user.click(take());
  expect(net.request).toHaveBeenLastCalledWith('credit:give', { to: 'hugo', delta: -25 });
  await user.click(give());
  expect(net.request).toHaveBeenLastCalledWith('credit:give', { to: 'hugo', delta: 25 });
  expect(onClose).toHaveBeenCalledTimes(2);
});

test('an amount that is no whole number stops both buttons and says the range', async () => {
  const user = userEvent.setup();
  render(<CreditModal members={MEMBERS} initial="hugo" onClose={() => {}} />);
  const amount = screen.getByRole('textbox', { name: 'Valeur' });
  await user.clear(amount);
  await user.type(amount, 'x');
  expect(screen.getByText(/Un nombre entier de 1 à/)).toBeTruthy();
  expect(take().disabled).toBe(true);
  expect(give().disabled).toBe(true);
});

test('the server’s refusal is said and the window stays open', async () => {
  const user = userEvent.setup();
  const onClose = vi.fn();
  net.request.mockResolvedValue({ ok: false, error: 'Trop vite.' });
  render(<CreditModal members={MEMBERS} initial="hugo" onClose={onClose} />);
  await user.click(give());
  expect(await screen.findByText('Trop vite.')).toBeTruthy();
  expect(onClose).not.toHaveBeenCalled();
});
