// @vitest-environment happy-dom
// Where a key belongs: a form control or a text being written takes the keys; only a place that types text takes
// Ctrl+Z.
import { expect, test } from 'vitest';
import { takesKeys, typesText } from './typing';

/** An element of `tag` (`input:range`: an input of that type). */
const el = (spec: string) => {
  const [tag, type] = spec.split(':');
  const e = document.createElement(tag);
  if (type) e.setAttribute('type', type);
  return e;
};

test('a form control or a text being written takes the keys; a button, the page do not', () => {
  for (const h of ['input', 'input:range', 'textarea', 'select']) expect(takesKeys(el(h))).toBe(true);
  const editable = el('div');
  Object.defineProperty(editable, 'isContentEditable', { value: true });
  expect(takesKeys(editable)).toBe(true);
  expect(takesKeys(el('button'))).toBe(false);
  expect(takesKeys(document)).toBe(false);
  expect(takesKeys(null)).toBe(false);
});

test('a place that types text: a field, a text area; not a slider, a box, a radio, a button, a list', () => {
  for (const h of ['input', 'input:search', 'textarea']) expect(typesText(el(h))).toBe(true);
  for (const h of ['range', 'checkbox', 'radio', 'button']) expect(typesText(el(`input:${h}`))).toBe(false);
  expect(typesText(el('select'))).toBe(false);
});
