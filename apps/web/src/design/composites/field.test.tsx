// @vitest-environment happy-dom
// Field: its label, its error.
import { expect, test } from 'vitest';
import { Field, TextInput } from '..';
import { outline } from '../../testing/outline';

test('a label around the field, a div with its error', () => {
  expect(
    outline(
      <Field label="Pseudo">
        <TextInput name="pseudo" />
      </Field>,
    ),
  ).toEqual({
    tag: 'label',
    classes: ['field'],
    children: [
      { tag: 'span', children: ['Pseudo'] },
      { tag: 'input', attrs: { name: 'pseudo' } },
    ],
  });
  expect(
    outline(
      <Field as="div" label="Clé" error="Non">
        <TextInput mono />
      </Field>,
    ),
  ).toEqual({
    tag: 'div',
    classes: ['field'],
    children: [
      { tag: 'span', children: ['Clé'] },
      { tag: 'input', classes: ['mono'] },
      { tag: 'p', classes: ['alert'], attrs: { role: 'alert' }, children: ['Non'] },
    ],
  });
});
