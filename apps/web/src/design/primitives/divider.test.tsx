// @vitest-environment happy-dom
// Divider: a separator named by its label.
import { describe, expect, test } from 'vitest';
import { Divider } from '..';
import { outline } from '../../testing/outline';

describe('Divider', () => {
  test('a separator named by its label, the label in the middle', () => {
    expect(outline(<Divider label="Hier" />)).toEqual({
      tag: 'div',
      classes: ['divider'],
      attrs: { role: 'separator', 'aria-label': 'Hier' },
      children: [{ tag: 'span', classes: ['divider-label'], children: ['Hier'] }],
    });
  });
  test('without a label: the line alone', () => {
    expect(outline(<Divider className="x" />)).toEqual({
      tag: 'div',
      classes: ['divider', 'x'],
      attrs: { role: 'separator' },
    });
  });
});
