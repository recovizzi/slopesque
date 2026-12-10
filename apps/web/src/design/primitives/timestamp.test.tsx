// @vitest-environment happy-dom
// Timestamp: its time, its exact instant, its full date in the library's tooltip and for screen readers.
import { renderToStaticMarkup as html } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import { Timestamp } from '..';
import { outlineAll } from '../../testing/outline';

const AT = new Date(2026, 10, 28, 14, 32, 7).getTime();

describe('Timestamp', () => {
  test('the time, the exact instant, the full date in its tooltip, focusable, described by the same text', () => {
    const [time, tip] = outlineAll(<Timestamp at={AT} />);
    const id = typeof tip === 'object' ? tip.attrs?.id : undefined;
    expect(id).toBeTruthy();
    expect(time).toEqual({
      tag: 'time',
      classes: ['timestamp'],
      attrs: {
        datetime: new Date(AT).toISOString(),
        'data-tip': 'samedi 28 novembre 2026 à 14:32',
        tabindex: '0',
        'aria-describedby': id,
      },
      children: ['14:32'],
    });
    expect(tip).toEqual({ tag: 'span', attrs: { id, hidden: '' }, children: ['samedi 28 novembre 2026 à 14:32'] });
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
