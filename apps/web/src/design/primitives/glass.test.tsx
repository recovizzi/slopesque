// @vitest-environment happy-dom
// Glass: a block on the glass surface.
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import { Glass, TextInput } from '..';
import { outline } from '../../testing/outline';

describe('Glass', () => {
  test('a block on the glass surface, as the element asked, its own class kept', () => {
    const html = renderToStaticMarkup(
      <Glass as="form" className="viewer-reply" aria-label="Répondre">
        <TextInput placeholder="Répondre à l'image…" />
      </Glass>,
    );
    expect(html).toMatch(/^<form class="glass viewer-reply" aria-label="Répondre"><input placeholder=/);
    expect(outline(<Glass>la vue</Glass>)).toEqual({ tag: 'div', classes: ['glass'], children: ['la vue'] });
  });
});
