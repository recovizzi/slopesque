// @vitest-environment happy-dom
// Felt: the card table's cloth, in its two sizes.
import { describe, expect, test } from 'vitest';
import { Felt } from '..';
import { outline } from '../../testing/outline';

describe('Felt', () => {
  test('large by default, small; its attributes', () => {
    expect(outline(<Felt className="table" data-x="1" />)).toEqual({
      tag: 'div',
      classes: ['felt', 'table'],
      attrs: { 'data-x': '1' },
    });
    expect(outline(<Felt size="sm">a</Felt>)).toEqual({ tag: 'div', classes: ['felt', 'sm'], children: ['a'] });
  });
});
