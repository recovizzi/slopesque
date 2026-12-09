// @vitest-environment happy-dom
// PageCard: its tones, its title.
import { expect, test } from 'vitest';
import { PageCard } from '..';
import { outline } from '../../testing/outline';

test('a titled card', () => {
  expect(
    outline(
      <PageCard tone="offline" title="Serveur injoignable">
        <p>…</p>
      </PageCard>,
    ),
  ).toEqual({
    tag: 'div',
    classes: ['offline', 'page-card'],
    children: [
      { tag: 'h1', children: ['Serveur injoignable'] },
      { tag: 'p', children: ['…'] },
    ],
  });
});

test('PageCard: its tones', () => {
  expect(outline(<PageCard title="Oups" tone="offline" />)).toEqual({
    tag: 'div',
    classes: ['offline', 'page-card'],
    children: [{ tag: 'h1', children: ['Oups'] }],
  });
  expect(outline(<PageCard title="Bienvenue" tone="accent" />)).toEqual({
    tag: 'div',
    classes: ['accent', 'page-card'],
    children: [{ tag: 'h1', children: ['Bienvenue'] }],
  });
});
