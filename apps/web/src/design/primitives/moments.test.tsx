// Timestamp (its time, its exact instant, its full date in the library's tooltip and for screen readers) and Divider (a separator named by its label).
import { renderToStaticMarkup as html } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import { Divider, Timestamp } from '..';

const AT = new Date(2026, 10, 28, 14, 32, 7).getTime();

describe('Timestamp', () => {
  test('the time, the exact instant, the full date in its tooltip, focusable, described by the same text', () => {
    const m = html(<Timestamp at={AT} />);
    const id = /aria-describedby="([^"]+)"/.exec(m)?.[1];
    expect(m).toBe(
      `<time class="timestamp" dateTime="${new Date(AT).toISOString()}" data-tip="samedi 28 novembre 2026 à 14:32" ` +
        `tabindex="0" aria-describedby="${id}">14:32</time><span id="${id}" hidden="">samedi 28 novembre 2026 à 14:32</span>`,
    );
  });
  test('its class and another tip', () => {
    expect(html(<Timestamp at={AT} className="msg-time" tip="envoyé" />)).toContain(
      'class="timestamp msg-time" dateTime',
    );
    const m = html(<Timestamp at={AT} tip="envoyé" />);
    expect(m).toContain('data-tip="envoyé"');
    expect(m).toContain('hidden="">envoyé</span>');
    expect(m).not.toContain('title=');
  });
});

describe('Divider', () => {
  test('a separator named by its label, the label in the middle', () => {
    expect(html(<Divider label="Hier" />)).toBe(
      '<div role="separator" aria-label="Hier" class="divider"><span class="divider-label">Hier</span></div>',
    );
  });
  test('without a label: the line alone', () => {
    expect(html(<Divider className="x" />)).toBe('<div role="separator" class="divider x"></div>');
  });
});
