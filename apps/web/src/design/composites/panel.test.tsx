// @vitest-environment happy-dom
// Panel and PanelHead: its tones, its head.
import { expect, test } from 'vitest';
import { Panel, PanelHead } from '..';
import { outline } from '../../testing/outline';

test('Panel and PanelHead', () => {
  expect(outline(<Panel>x</Panel>)).toEqual({ tag: 'div', classes: ['panel'], children: ['x'] });
  expect(outline(<Panel as="section" tone="danger" pad="lg" elevated />)).toEqual({
    tag: 'section',
    classes: ['danger', 'elevated', 'pad-lg', 'panel'],
  });
  expect(outline(<PanelHead title="Vote" aside="2/4" />)).toEqual({
    tag: 'div',
    classes: ['panel-head'],
    children: [
      { tag: 'b', classes: ['panel-title'], children: ['Vote'] },
      { tag: 'span', classes: ['panel-aside'], children: ['2/4'] },
    ],
  });
});
