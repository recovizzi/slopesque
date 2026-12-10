// @vitest-environment happy-dom
// EmptyState: a message, framed or not, with its action.
import { expect, test } from 'vitest';
import { EmptyState } from '..';
import { outline } from '../../testing/outline';

test('framed, with an action', () => {
  expect(outline(<EmptyState action={<i />}>Rien</EmptyState>)).toEqual({
    tag: 'div',
    classes: ['empty-state'],
    children: [{ tag: 'p', classes: ['align-center', 'note'], children: ['Rien'] }, { tag: 'i' }],
  });
  expect(
    outline(
      <EmptyState framed className="x">
        Rien
      </EmptyState>,
    ),
  ).toEqual({
    tag: 'div',
    classes: ['empty-state', 'framed', 'x'],
    children: [{ tag: 'p', classes: ['align-center', 'inherit', 'note'], children: ['Rien'] }],
  });
});
