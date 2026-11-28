// Timestamp (its time, its exact instant, its full date in its tip) and Divider (a separator named by its label).
import { renderToStaticMarkup as html } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import { Divider, Timestamp } from '..';

const AT = new Date(2026, 10, 28, 14, 32, 7).getTime();

describe('Timestamp', () => {
  test('the time, the exact instant, the full date in its tip', () => {
    expect(html(<Timestamp at={AT} />)).toBe(
      `<time class="timestamp" dateTime="${new Date(AT).toISOString()}" title="samedi 28 novembre 2026 à 14:32">14:32</time>`,
    );
  });
  test('its class and another tip', () => {
    expect(html(<Timestamp at={AT} className="msg-time" title="envoyé" />)).toContain(
      'class="timestamp msg-time" dateTime',
    );
    expect(html(<Timestamp at={AT} title="envoyé" />)).toContain('title="envoyé"');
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
