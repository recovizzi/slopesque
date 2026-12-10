// @vitest-environment happy-dom
// Select: its options, the value chosen.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { Select } from '..';

test('Select: its options, the value chosen', async () => {
  const onChange = vi.fn();
  render(
    <Select
      aria-label="Jeu"
      value="a"
      onChange={onChange}
      options={[
        { value: 'a', label: 'A' },
        { value: 'b', label: 'B' },
        { value: 'c', label: 'C', disabled: true },
      ]}
    />,
  );
  expect(screen.getByRole('option', { name: 'C' })).toHaveProperty('disabled', true);
  await userEvent.selectOptions(screen.getByLabelText('Jeu'), 'b');
  expect(onChange).toHaveBeenCalledWith('b');
});
