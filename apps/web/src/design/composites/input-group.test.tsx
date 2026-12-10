// @vitest-environment happy-dom
// InputGroup: a prefix before the field, its tone, its icon, or the field alone.
import { renderToStaticMarkup as html } from 'react-dom/server';
import { expect, test } from 'vitest';
import { InputGroup, TextInput } from '..';
import { outline } from '../../testing/outline';

test('InputGroup: the prefix before the field, its tone, its icon', () => {
  expect(
    outline(
      <InputGroup addon="http" addonTitle="Non chiffrée">
        <TextInput name="url" />
      </InputGroup>,
    ),
  ).toEqual({
    tag: 'div',
    classes: ['input-group'],
    children: [
      { tag: 'span', classes: ['input-addon'], attrs: { title: 'Non chiffrée' }, children: ['http'] },
      { tag: 'input', attrs: { name: 'url' } },
    ],
  });
  expect(
    html(
      <InputGroup addon="https" tone="ok" icon="lock">
        <TextInput />
      </InputGroup>,
    ),
  ).toMatch(/^<div class="input-group"><span class="input-addon ok"><svg .*<\/svg>https<\/span><input\/><\/div>$/);
});

test('InputGroup icon-only prefix: a named image, in a tone', () => {
  expect(
    html(
      <InputGroup addon="" tone="danger" icon="unlock" addonLabel="Non sécurisée" addonTitle="Non sécurisée">
        <TextInput />
      </InputGroup>,
    ),
  ).toMatch(/<span class="input-addon danger" title="Non sécurisée" role="img" aria-label="Non sécurisée"><svg /);
});

test('InputGroup without a prefix: the field alone', () => {
  expect(
    outline(
      <InputGroup addon={null}>
        <TextInput />
      </InputGroup>,
    ),
  ).toEqual({ tag: 'div', classes: ['input-group'], children: [{ tag: 'input' }] });
});
