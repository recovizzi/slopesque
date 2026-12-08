// @ts-check
// The service worker's colours (src/colors.js) mirror the light theme's tokens of the web app: the same values.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { it } from 'node:test';
import { ACCENT, DANGER, INK, WHITE } from '../src/colors.js';

const tokens = path.resolve(import.meta.dirname, '../../web/src/design/tokens/tokens.css');

/** The value of a custom property in the first `:root` block (the light theme), as six lowercase hex digits.
 *  @param {string} name */
function token(name) {
  const root = fs.readFileSync(tokens, 'utf8').match(/:root\s*\{([^}]*)\}/)?.[1] ?? '';
  const hex = root.match(new RegExp(`--${name}:\\s*#([0-9a-f]{3}|[0-9a-f]{6})\\b`, 'i'))?.[1];
  assert.ok(hex, `--${name} is a hex colour in tokens.css's :root`);
  return `#${(hex.length === 3 ? [...hex].map(d => d + d).join('') : hex).toLowerCase()}`;
}

it('mirrors the light theme tokens', () => {
  assert.equal(INK, token('ink'));
  assert.equal(WHITE, token('on-color'));
  assert.equal(DANGER, token('danger'));
  assert.equal(ACCENT, token('accent'));
});
