// @vitest-environment happy-dom
// Checkbox: with its label, or bare with its class.
import { expect, test } from 'vitest';
import { Checkbox } from '..';
import { outline } from '../../testing/outline';

test('a labelled box, the bare one', () => {
  expect(outline(<Checkbox label="Oui" checked readOnly />)).toEqual({
    tag: 'label',
    classes: ['check'],
    children: [
      { tag: 'input', attrs: { type: 'checkbox', readonly: '', checked: '' } },
      { tag: 'span', children: ['Oui'] },
    ],
  });
  expect(outline(<Checkbox aria-label="Choisir" className="pick" checked readOnly />)).toEqual({
    tag: 'input',
    classes: ['pick'],
    attrs: { type: 'checkbox', 'aria-label': 'Choisir', readonly: '', checked: '' },
  });
});
