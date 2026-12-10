// @vitest-environment happy-dom
// Choice: a button of a few, with media, as a tile, selected or current.
import { renderToStaticMarkup as html } from 'react-dom/server';
import { expect, test } from 'vitest';
import { Choice } from '..';
import { outline } from '../../testing/outline';

test('Choice keeps its markup, and gains media, tile and selected', () => {
  expect(outline(<Choice title="A" help="b" onClick={() => undefined} />)).toEqual({
    tag: 'button',
    classes: ['choice'],
    attrs: { type: 'button' },
    children: [
      { tag: 'b', children: ['A'] },
      { tag: 'small', children: ['b'] },
    ],
  });
  const m = html(<Choice title="A" media={<i />} layout="tile" selected onClick={() => undefined} />);
  expect(m).toContain('class="choice tile with-media"');
  expect(m).toContain('aria-pressed="true"');
  expect(m).toContain('<span class="choice-media"><i></i></span>');
  expect(
    outline(
      <Choice title="A" layout="tile" current className="act-tile" onClick={() => undefined}>
        <i>en cours</i>
      </Choice>,
    ),
  ).toEqual({
    tag: 'button',
    classes: ['act-tile', 'choice', 'tile'],
    attrs: { type: 'button', 'aria-current': 'true' },
    children: [
      { tag: 'b', children: ['A'] },
      { tag: 'i', children: ['en cours'] },
    ],
  });
});
