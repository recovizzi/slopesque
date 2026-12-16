// @vitest-environment happy-dom
// NumberStepper: a spinbutton with its values read; keys, buttons and typing; the number is brought onto its grid when
// the field loses the focus, with a sentence that says so; text that is no number goes back.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { expect, test, vi } from 'vitest';
import { NumberStepper, type NumberStepperProps } from '..';

function Pages(props: Partial<NumberStepperProps> & { start?: number }) {
  const [n, setN] = useState(props.start ?? 8);
  return (
    <>
      <NumberStepper aria-label="Pages" min={4} max={40} step={2} {...props} value={n} onChange={setN} />
      <p data-testid="value">{n}</p>
    </>
  );
}
const field = () => screen.getByRole('spinbutton', { name: 'Pages' }) as HTMLInputElement;
const current = () => screen.getByTestId('value').textContent;

test('a spinbutton: its value and bounds are read', () => {
  render(<Pages />);
  expect(field().getAttribute('aria-valuenow')).toBe('8');
  expect(field().getAttribute('aria-valuemin')).toBe('4');
  expect(field().getAttribute('aria-valuemax')).toBe('40');
});

test('the keys: arrows by one step, pages by ten, Home and End to the bounds', async () => {
  render(<Pages />);
  await userEvent.click(field());
  await userEvent.keyboard('{ArrowUp}');
  expect(current()).toBe('10');
  await userEvent.keyboard('{ArrowDown}{ArrowDown}');
  expect(current()).toBe('6');
  await userEvent.keyboard('{PageUp}');
  expect(current()).toBe('26');
  await userEvent.keyboard('{End}');
  expect(current()).toBe('40');
  await userEvent.keyboard('{Home}');
  expect(current()).toBe('4');
  await userEvent.keyboard('{ArrowDown}');
  expect(current()).toBe('4');
});

test('the buttons step, and stop at the bounds', async () => {
  render(<Pages start={4} />);
  const minus = screen.getByRole('button', { name: 'Diminuer' }) as HTMLButtonElement;
  expect(minus.disabled).toBe(true);
  expect(minus.tabIndex).toBe(-1);
  await userEvent.click(screen.getByRole('button', { name: 'Augmenter' }));
  expect(current()).toBe('6');
});

test('an odd number typed is rounded to the even one when the field is left, and the sentence says it', async () => {
  render(<Pages start={4} />);
  await userEvent.clear(field());
  await userEvent.type(field(), '13');
  expect(current()).toBe('4');
  await userEvent.tab();
  expect(current()).toBe('14');
  expect(field().value).toBe('14');
  expect(screen.getByRole('status').textContent).toBe('Arrondi au nombre pair.');
  await userEvent.clear(field());
  await userEvent.type(field(), '99{Enter}');
  expect(field().value).toBe('40');
  expect(screen.getByRole('status').textContent).toBe('Ramené au maximum : 40.');
});

test('a text that is no number goes back to the value; disabled blocks all', async () => {
  const { rerender } = render(<Pages />);
  await userEvent.clear(field());
  await userEvent.type(field(), 'abc');
  await userEvent.tab();
  expect(field().value).toBe('8');
  expect(screen.getByRole('status').textContent).toBe('');
  rerender(<Pages disabled />);
  expect(field().disabled).toBe(true);
  expect((screen.getByRole('button', { name: 'Augmenter' }) as HTMLButtonElement).disabled).toBe(true);
});

test('a decimal step: written in French, stepped without noise, a comma typed read; Enter told once settled', async () => {
  const onEnter = vi.fn();
  render(<Pages start={1.15} min={0.8} max={3} step={0.05} onEnter={onEnter} />);
  expect(field().value).toBe('1,15');
  field().focus();
  await userEvent.keyboard('{ArrowUp}');
  expect(field().value).toBe('1,2');
  expect(current()).toBe('1.2');
  await userEvent.clear(field());
  await userEvent.type(field(), '1,5{Enter}');
  expect(current()).toBe('1.5');
  expect(onEnter).toHaveBeenCalledTimes(1);
  expect(screen.queryByText(/Arrondi/)).toBeNull();
});
