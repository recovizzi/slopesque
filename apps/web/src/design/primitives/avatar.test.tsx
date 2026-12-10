// @vitest-environment happy-dom
// Avatar: its sizes, its colour, the robot.
import { renderToStaticMarkup as html } from 'react-dom/server';
import { expect, test } from 'vitest';
import { Avatar } from '..';
import { outline } from '../../testing/outline';

test('Avatar: md has no size class, className passes, robot has its icon', () => {
  expect(html(<Avatar name="Tom" hue={1} size="md" className="x" />)).toContain('class="avatar x"');
  const robot = html(<Avatar name="R" hue={1} robot size="xs" />);
  expect(robot).toContain('avatar xs robot');
  expect(robot).toContain('<svg');
  // a colour instead of the hue's (a card table's seat no player is behind): its initial kept
  expect(outline(<Avatar name="Biscotte" hue={1} color="var(--cg-robot)" size="xs" />)).toEqual({
    tag: 'span',
    classes: ['avatar', 'xs'],
    attrs: { style: '--c:var(--cg-robot)' },
    children: ['B'],
  });
});
