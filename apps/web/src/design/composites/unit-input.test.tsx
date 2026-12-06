// @vitest-environment happy-dom
// UnitInput: a number field and its unit — the text written goes to the owner; a click on the unit asks for the next
// one (round the end), its name saying the unit and the next; the owner converts; the text beside it shown.
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, expect, test } from 'vitest';
import { Field, UnitInput } from '..';

afterEach(cleanup);

const NAME = 'Durée';
const UNITS = [
  { value: 's', label: 's' },
  { value: 'frames', label: 'images' },
] as const;

function Length() {
  const [unit, setUnit] = useState<'s' | 'frames'>('s'),
    [text, setText] = useState('2');
  return (
    <Field as="div" label="Durée">
      <UnitInput
        aria-label={NAME}
        value={text}
        onChange={setText}
        units={UNITS}
        unit={unit}
        onUnit={u => {
          const n = Number(text.replace(',', '.'));
          setText(u === 'frames' ? String(Math.round(n * 10)) : String(n / 10).replace('.', ','));
          setUnit(u);
        }}
        aside="10 images/s"
      />
    </Field>
  );
}

test('the unit switches and the owner converts; the field keeps its label; the rate beside', async () => {
  render(<Length />);
  const field = screen.getByRole('textbox', { name: 'Durée' });
  expect(screen.getByText('10 images/s').classList.contains('unit-input-aside')).toBe(true);
  await userEvent.click(screen.getByRole('button', { name: 'Unité : s — passer en images' }));
  expect((field as HTMLInputElement).value).toBe('20');
  const unit = screen.getByRole('button', { name: 'Unité : images — passer en s' });
  expect(unit.textContent).toBe('images');
  await userEvent.clear(field);
  await userEvent.type(field, '4');
  await userEvent.click(unit);
  expect((field as HTMLInputElement).value).toBe('0,4');
  expect(screen.getByRole('button', { name: /^Unité : s/ }).textContent).toBe('s');
});
