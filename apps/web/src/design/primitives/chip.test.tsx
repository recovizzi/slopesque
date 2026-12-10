// @vitest-environment happy-dom
// Chip: a list item with its dot.
import { expect, test } from 'vitest';
import { Chip } from '..';
import { outline } from '../../testing/outline';

test('a chip with its dot', () => {
  expect(
    outline(
      <Chip color="red" done>
        Léa
      </Chip>,
    ),
  ).toEqual({
    tag: 'li',
    classes: ['chip', 'done'],
    attrs: { style: '--c:red' },
    children: [{ tag: 'span', classes: ['dot'], attrs: { style: '--c:red' } }, 'Léa ✓'],
  });
});
