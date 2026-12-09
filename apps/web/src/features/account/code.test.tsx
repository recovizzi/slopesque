// @vitest-environment happy-dom
// The first launch and the window to change my code: the welcome page (the code drawn, « Continuer » keeps it), the
// three ways, the code typed (strength, « C'est déjà ton code »), the server's check, the confirmation that asks the
// code to be noted first when an account is left behind, and the steps alone.
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, test, vi } from 'vitest';
import { useStore } from '../../app/store';
import { account } from '../../testing/room';
import { CodeModal } from './CodeModal';
import { ChooseStep, ConfirmStep, EditStep } from './CodeSteps';
import { Welcome } from './Welcome';

const net = vi.hoisted(() => ({
  checkCode: vi.fn(),
  connect: vi.fn(),
  request: vi.fn(),
}));
vi.mock('../../app/net', () => net);
vi.mock('./check', () => ({ checkCode: net.checkCode }));

const CODE = 'ABCD-EFGH-JKLM-NPQR';
const found = (over: Record<string, unknown> = {}) => ({
  ok: true,
  value: { exists: false, retired: false, name: null, triesLeft: null, retryMs: null, ...over },
});

beforeEach(() => {
  net.checkCode.mockReset();
  net.connect.mockReset();
  net.request.mockReset();
  useStore.setState({ device: { ...useStore.getState().device, code: 'WXYZ-2345-6789-HJKL' }, account: account() });
});

test('the welcome page: the code drawn, « Continuer » keeps it and connects, the others say their way', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<Welcome code={CODE} onChange={onChange} />);
  expect(screen.getByText(CODE)).toBeTruthy();
  await user.click(screen.getByRole('button', { name: "J'ai déjà un code" }));
  await user.click(screen.getByRole('button', { name: 'Choisir mon code' }));
  expect(onChange.mock.calls).toEqual([['resume'], ['new']]);
  await user.click(screen.getByRole('button', { name: 'Continuer avec ce code' }));
  expect(useStore.getState().device.code).toBe(CODE);
  expect(net.connect).toHaveBeenCalledTimes(1);
});

test('the three ways to choose', async () => {
  const user = userEvent.setup();
  const onChoose = vi.fn();
  render(<ChooseStep onChoose={onChoose} back={<button>Retour</button>} />);
  await user.click(screen.getByRole('button', { name: /Renouveler mon code/ }));
  await user.click(screen.getByRole('button', { name: /Reprendre un compte existant/ }));
  await user.click(screen.getByRole('button', { name: /Repartir de zéro/ }));
  expect(onChoose.mock.calls).toEqual([['renew'], ['resume'], ['new']]);
});

test('typing a code: its strength is said for a new one, the hint for an existing one, a draw fills the field', async () => {
  const user = userEvent.setup();
  const onCode = vi.fn();
  const { rerender } = render(<EditStep mode="new" code="abc" error="" onCode={onCode} buttons={null} />);
  expect(screen.getByRole('textbox')).toBeTruthy();
  await user.click(screen.getByRole('button', { name: 'Tirer un code au hasard' }));
  expect(onCode).toHaveBeenCalledTimes(1);
  expect(onCode.mock.calls[0]![0]).toMatch(/^[A-Z0-9-]{16,}$/);
  rerender(<EditStep mode="resume" code="" error="Aucun compte." onCode={onCode} buttons={null} />);
  expect(screen.getByText(/Tape le code affiché sur ton autre appareil/)).toBeTruthy();
  expect(screen.getByText('Aucun compte.')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Tirer un code au hasard' })).toBeNull();
});

test('the confirmation: nothing to note on the first launch; leaving an account asks its code ticked first', async () => {
  const user = userEvent.setup();
  const props = {
    mode: 'new' as const,
    code: CODE,
    found: null,
    noted: false,
    onNoted: vi.fn(),
    error: '',
    busy: false,
  };
  const { rerender } = render(<ConfirmStep {...props} first back={null} />);
  expect(screen.getByText(/Ton compte sera créé avec le code/)).toBeTruthy();
  expect((screen.getByRole('button', { name: 'Créer ce compte' }) as HTMLButtonElement).disabled).toBe(false);
  rerender(<ConfirmStep {...props} first={false} back={null} />);
  expect(screen.getByText(/Tu quittes ton compte actuel \(Léa\)/)).toBeTruthy();
  expect((screen.getByRole('button', { name: 'Créer ce compte' }) as HTMLButtonElement).disabled).toBe(true);
  await user.click(screen.getByRole('checkbox', { name: "J'ai noté mon code actuel" }));
  expect(props.onNoted).toHaveBeenCalledWith(true);
  rerender(<ConfirmStep {...props} first={false} noted back={null} />);
  expect((screen.getByRole('button', { name: 'Créer ce compte' }) as HTMLButtonElement).disabled).toBe(false);
  rerender(<ConfirmStep {...props} mode="renew" first={false} noted back={null} />);
  expect(screen.getByRole('button', { name: 'Renouveler mon code' })).toBeTruthy();
  rerender(<ConfirmStep {...props} mode="resume" found="Max" first back={null} />);
  expect(screen.getByText('Max')).toBeTruthy();
});

test('the window: choose « Reprendre », the server finds the account, the confirmation, the code kept and connected', async () => {
  const user = userEvent.setup();
  const onDone = vi.fn();
  net.checkCode.mockResolvedValue(found({ exists: true, name: 'Max' }));
  render(<CodeModal first={false} start={null} onClose={() => {}} onDone={onDone} />);
  expect(screen.getByRole('dialog', { name: 'Changer de code utilisateur' })).toBeTruthy();
  await user.click(screen.getByRole('button', { name: /Reprendre un compte existant/ }));
  const next = () => screen.getByRole('button', { name: 'Continuer' }) as HTMLButtonElement;
  expect(next().disabled).toBe(true);
  await user.type(screen.getByRole('textbox'), 'qrst-2345-6789-hjkl');
  await user.click(next());
  expect(net.checkCode).toHaveBeenCalledWith(useStore.getState().device.server, 'qrst-2345-6789-hjkl', true);
  await user.click(await screen.findByRole('checkbox', { name: "J'ai noté mon code actuel" }));
  await user.click(screen.getByRole('button', { name: 'Reprendre ce compte' }));
  expect(useStore.getState().device.code).toBe('QRST-2345-6789-HJKL');
  expect(net.connect).toHaveBeenCalledTimes(1);
  expect(onDone).toHaveBeenCalledTimes(1);
});

test('the window: my own code is refused at once; an unknown code is said, with its tries left', async () => {
  const user = userEvent.setup();
  net.checkCode.mockResolvedValue(found({ exists: false, triesLeft: 2 }));
  render(<CodeModal first={false} start="resume" onClose={() => {}} onDone={() => {}} />);
  const field = screen.getByRole('textbox');
  await user.type(field, 'wxyz-2345-6789-hjkl');
  await user.click(screen.getByRole('button', { name: 'Continuer' }));
  expect(await screen.findByText("C'est déjà ton code.")).toBeTruthy();
  expect(net.checkCode).not.toHaveBeenCalled();
  await user.clear(field);
  await user.type(field, 'abcd-2345-6789-hjkl');
  await user.click(screen.getByRole('button', { name: 'Continuer' }));
  expect(await screen.findByText(/Aucun compte avec ce code sur ce serveur.*Encore 2 essais/)).toBeTruthy();
});

test('the window: renewing asks the server; a refusal brings the edit back with its reason', async () => {
  const user = userEvent.setup();
  net.checkCode.mockResolvedValue(found());
  net.request.mockResolvedValue({ ok: false, error: 'Code refusé.' });
  render(<CodeModal first={false} start="renew" onClose={() => {}} onDone={() => {}} />);
  await user.click(screen.getByRole('button', { name: 'Continuer' }));
  await user.click(await screen.findByRole('checkbox', { name: "J'ai noté mon nouveau code" }));
  await user.click(screen.getByRole('button', { name: 'Renouveler mon code' }));
  expect(net.request).toHaveBeenCalledWith('account:renew', { code: expect.stringMatching(/^[A-Z0-9-]+$/) });
  expect(await screen.findByText('Code refusé.')).toBeTruthy();
  expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'Continuer' })).toBeTruthy();
  expect(useStore.getState().device.code).toBe('WXYZ-2345-6789-HJKL');
});
