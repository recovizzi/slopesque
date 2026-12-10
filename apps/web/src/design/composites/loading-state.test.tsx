// @vitest-environment happy-dom
// LoadingState: a busy status.
import { renderToStaticMarkup as html } from 'react-dom/server';
import { expect, test } from 'vitest';
import { LoadingState } from '..';

test('a status being busy', () => {
  expect(html(<LoadingState>Connexion…</LoadingState>)).toContain('role="status" aria-busy="true"');
});
