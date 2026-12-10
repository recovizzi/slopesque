// @vitest-environment happy-dom
// Range: its class and attributes.
import { expect, test } from 'vitest';
import { Range } from '..';
import { outline } from '../../testing/outline';

test('a range with its class', () => {
  expect(outline(<Range className="hue-range" min={0} max={359} value={10} readOnly />)).toEqual({
    tag: 'input',
    classes: ['hue-range'],
    attrs: { type: 'range', min: '0', max: '359', readonly: '', value: '10' },
  });
});
