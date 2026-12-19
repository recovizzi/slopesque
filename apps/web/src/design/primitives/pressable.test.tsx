// @vitest-environment happy-dom
// Pressable: the bare button, and its `bare` look.
import { expect, test } from 'vitest';
import { Pressable } from '..';
import { outline } from '../../testing/outline';

test('the bare button, its look from the feature', () => {
  expect(
    outline(
      <Pressable className="seat-kick" data-action="kick" title="Exclure ?">
        x
      </Pressable>,
    ),
  ).toEqual({
    tag: 'button',
    classes: ['seat-kick'],
    attrs: { type: 'button', 'data-action': 'kick', title: 'Exclure ?' },
    children: ['x'],
  });
  expect(outline(<Pressable type="submit">y</Pressable>)).toEqual({
    tag: 'button',
    attrs: { type: 'submit' },
    children: ['y'],
  });
});

test("bare: the button's own look taken off, the feature's class kept", () => {
  expect(
    outline(
      <Pressable bare className="mph-thumb">
        z
      </Pressable>,
    ),
  ).toEqual({
    tag: 'button',
    classes: ['mph-thumb', 'pressable-bare'],
    attrs: { type: 'button' },
    children: ['z'],
  });
});
