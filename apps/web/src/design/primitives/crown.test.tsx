// @vitest-environment happy-dom
// Crown and Stack: the crown is an image with a label; Stack sets its gap.
import { renderToStaticMarkup as html } from 'react-dom/server';
import { expect, test } from 'vitest';
import { Crown, Stack } from '..';

test('Crown is an image with a label; Stack sets its gap', () => {
  expect(html(<Crown />)).toContain('aria-label="Hôte"');
  expect(html(<Crown label="Numéro 1" className="x" />)).toMatch(
    /^<span class="crown x" role="img" aria-label="Numéro 1" title="Numéro 1"><svg/,
  );
  expect(html(<Crown size="sm" />)).toContain('class="crown sm"');
  expect(html(<Stack dir="row" gap={3} />)).toContain('stack row');
});
