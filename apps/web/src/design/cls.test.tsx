// @vitest-environment happy-dom
// cls and cssVars.
import { describe, expect, test } from 'vitest';
import { cls, cssVars } from '.';
import { outline } from '../testing/outline';

describe('helpers', () => {
  test('cls joins the names given, the falsy ones left out', () => {
    expect(cls('btn', false, null, undefined, 'sm')).toBe('btn sm');
  });
  test('cssVars writes custom properties, skips the missing ones, keeps the plain ones', () => {
    expect(cssVars({ c: 'var(--accent)', p: 0.5, gone: undefined, none: null })).toEqual({
      '--c': 'var(--accent)',
      '--p': 0.5,
    });
    expect(cssVars({ c: 'x' }, { width: 10 })).toEqual({ width: 10, '--c': 'x' });
    expect(outline(<span style={cssVars({ c: 'x' })} />)).toEqual({ tag: 'span', attrs: { style: '--c:x' } });
  });
});
