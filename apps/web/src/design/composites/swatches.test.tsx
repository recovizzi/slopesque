// @vitest-environment happy-dom
// Swatches: the chosen one pressed; a swatch gives its colour; « Autre couleur » (offered with `any`) is ringed when
// the colour is none of them and opens the picker, whose changes come with `picking`; without `any`, no picker.
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, test, vi } from 'vitest';
import { Swatches } from '..';

const SW = ['#ffffff', '#c4e6fb'] as const;

test('the chosen one pressed; a swatch gives its colour; named as asked', async () => {
  const onChange = vi.fn();
  render(
    <Swatches
      label="Couleur du texte"
      swatches={SW}
      value="#c4e6fb"
      onChange={onChange}
      swatchLabel={c => `Couleur du texte ${c}`}
    />,
  );
  const group = screen.getByRole('group', { name: 'Couleur du texte' });
  expect(within(group).getByRole('button', { name: 'Couleur du texte #c4e6fb' }).getAttribute('aria-pressed')).toBe(
    'true',
  );
  await userEvent.click(within(group).getByRole('button', { name: 'Couleur du texte #ffffff' }));
  expect(onChange).toHaveBeenCalledWith('#ffffff');
  expect(screen.queryByRole('button', { name: 'Autre couleur' })).toBeNull();
});

test('« Autre couleur »: ringed for a colour of its own, its picker’s changes picking', async () => {
  const onChange = vi.fn();
  render(<Swatches label="Couleur du fond" swatches={SW} value="#ff8800" onChange={onChange} any />);
  const other = screen.getByRole('button', { name: 'Autre couleur' });
  expect(other.className).toContain('is-on');
  await userEvent.click(other);
  expect(other.getAttribute('aria-expanded')).toBe('true');
  expect(screen.getAllByRole('group', { name: 'Couleur du fond' })).toHaveLength(2); // the row, its picker
  const hex = screen.getByRole('textbox', { name: 'Code hexa' });
  await userEvent.clear(hex);
  await userEvent.type(hex, '#123456{Enter}');
  expect(onChange.mock.calls.at(-1)).toEqual(['#123456ff', true]);
});
