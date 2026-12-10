// @vitest-environment happy-dom
// Icon: drawn from the registry, stroked or filled; the editor's and the Dessin's icons.
import { renderToStaticMarkup, renderToStaticMarkup as html } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import { IconButton } from '..';
import { Icon } from './Icon';
import { ICONS, type IconName } from './icons';
import { outline } from '../../testing/outline';
import { DRAW_ICONS } from './icons-draw';

describe('icons', () => {
  test('<Icon> draws its shapes from the registry, stroked (or filled, as « play »)', () => {
    const svg = (n: IconName) => html(<Icon name={n} />).replace(/<\/(path|circle|rect)>/g, '');
    expect(outline(<Icon name="close" />)).toEqual({
      tag: 'svg',
      attrs: {
        viewbox: '0 0 24 24',
        width: '18',
        height: '18',
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': '2',
        'stroke-linecap': 'round',
        'stroke-linejoin': 'round',
        'aria-hidden': 'true',
      },
      children: [{ tag: 'path', attrs: { d: 'M6 6l12 12M18 6L6 18' } }],
    });
    expect(outline(<Icon name="play" />)).toEqual({
      tag: 'svg',
      attrs: { viewbox: '0 0 24 24', width: '28', height: '28', 'aria-hidden': 'true' },
      children: [{ tag: 'path', attrs: { d: 'M8 5v14l11-7z', fill: 'currentColor' } }],
    });
    for (const n of Object.keys(ICONS) as IconName[]) expect(svg(n)).toMatch(/^<svg viewBox="0 0 24 24".*<\/svg>$/);
  });
});

test('the editor icons are drawn', () => {
  for (const name of ['bold', 'italic', 'listOrdered', 'alignCenter', 'redo'] as const)
    expect(renderToStaticMarkup(<Icon name={name} />)).toMatch(/<svg[^>]*><(path|rect|circle)/);
});

describe('the Dessin icons', () => {
  test('all of them in the registry, drawn in the text colour', () => {
    expect(Object.keys(DRAW_ICONS)).toHaveLength(57);
    for (const n of Object.keys(DRAW_ICONS)) expect(ICONS).toHaveProperty(n);
    const html = renderToStaticMarkup(<IconButton icon="eraser" label="Gomme" />);
    expect(html).toContain('stroke="currentColor"');
    expect(html).toContain('stroke-width="2"');
  });
  test('Icon draws one by its name', () => {
    expect(renderToStaticMarkup(<Icon name="penTool" />)).toContain('<circle cx="12" cy="13" r="1.5">');
  });
});
