// @vitest-environment happy-dom
// Dot: its colour and size.
import { expect, test } from 'vitest';
import { Dot } from '..';
import { outline } from '../../testing/outline';

test('Dot: its colour and size', () => {
  expect(outline(<Dot color="red" />)).toEqual({ tag: 'span', classes: ['dot'], attrs: { style: '--c:red' } });
  expect(outline(<Dot color="red" size="md" className="x" />)).toEqual({
    tag: 'span',
    classes: ['dot', 'md', 'x'],
    attrs: { style: '--c:red' },
  });
});
