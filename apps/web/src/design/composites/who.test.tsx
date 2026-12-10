// @vitest-environment happy-dom
// Who: a name in its colour.
import { renderToStaticMarkup as html } from 'react-dom/server';
import { expect, test } from 'vitest';
import { Who } from '..';

test('Who: a name in its colour', () => {
  expect(html(<Who name="Léa" hue={222} />)).toMatch(/^<b style="color:[^"]+">Léa<\/b>$/);
});
