// @vitest-environment happy-dom
// Note: its tone, align and size.
import { expect, test } from 'vitest';
import { Note } from '..';
import { outline } from '../../testing/outline';

test('a tone', () => {
  expect(outline(<Note tone="ok">Joignable</Note>)).toEqual({
    tag: 'p',
    classes: ['note', 'ok-note'],
    children: ['Joignable'],
  });
});

test('align and size', () => {
  expect(outline(<Note align="center">x</Note>)).toEqual({
    tag: 'p',
    classes: ['align-center', 'note'],
    children: ['x'],
  });
  expect(
    outline(
      <Note align="center" size="inherit">
        x
      </Note>,
    ),
  ).toEqual({ tag: 'p', classes: ['align-center', 'inherit', 'note'], children: ['x'] });
});
