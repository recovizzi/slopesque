// @vitest-environment happy-dom
// Badge: .tag and its options, its custom properties.
import { renderToStaticMarkup as html } from 'react-dom/server';
import { expect, test } from 'vitest';
import { Badge, cssVars } from '..';
import { outline } from '../../testing/outline';

test('a tone', () => {
  expect(outline(<Badge tone="wait">En attente</Badge>)).toEqual({
    tag: 'span',
    classes: ['tag', 'wait'],
    children: ['En attente'],
  });
});

test('Badge keeps .tag and adds its options', () => {
  expect(outline(<Badge>Actuel</Badge>)).toEqual({ tag: 'span', classes: ['tag'], children: ['Actuel'] });
  expect(
    outline(
      <Badge tone="ok" size="xs" round mono>
        1
      </Badge>,
    ),
  ).toEqual({ tag: 'span', classes: ['mono', 'ok', 'round', 'tag', 'xs'], children: ['1'] });
  expect(
    html(
      <Badge tone="neutral" icon="clock">
        Durée 5 min
      </Badge>,
    ),
  ).toMatch(/^<span class="tag neutral has-icon"><svg [^>]*>.*<\/svg>Durée 5 min<\/span>$/);
});

test("Badge takes a feature's colours, geometry and outline through its custom properties", () => {
  const style = cssVars({ 'badge-bg': 'gold', 'badge-pad': '0 6px', 'badge-weight': 800, 'badge-ring': 'none' });
  expect(
    outline(
      <Badge tone="custom" style={style}>
        Relance
      </Badge>,
    ),
  ).toEqual({
    tag: 'span',
    classes: ['custom', 'tag'],
    attrs: { style: '--badge-bg:gold;--badge-pad:0 6px;--badge-weight:800;--badge-ring:none' },
    children: ['Relance'],
  });
});
