// @vitest-environment happy-dom
// Switch (openspec add-draw-app, ui-library « Interrupteur »): a role="switch" named by its label, aria-checked, Space
// and a click (on it or on its label) turn it over, disabled does nothing.
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { Switch } from '..';

afterEach(cleanup);

function Owned({ start = false }: { start?: boolean }) {
  const [on, setOn] = useState(start);
  return <Switch label="Aimanter à la grille" checked={on} onChange={setOn} />;
}

describe('Switch', () => {
  test('its markup: the switch in its label, the thumb, the text', () => {
    const html = renderToStaticMarkup(<Switch label="Son" checked onChange={() => undefined} />);
    expect(html).toBe(
      '<label class="switch"><button type="button" role="switch" class="switch-track" aria-checked="true">' +
        '<span class="switch-thumb"></span></button><span class="switch-label">Son</span></label>',
    );
    expect(renderToStaticMarkup(<Switch label="Son" checked={false} disabled />)).toContain(
      'class="switch is-disabled"',
    );
  });
  test('Space turns it on: aria-checked="true"', async () => {
    render(<Owned />);
    const sw = screen.getByRole('switch', { name: 'Aimanter à la grille' });
    expect(sw.getAttribute('aria-checked')).toBe('false');
    sw.focus();
    await userEvent.keyboard(' ');
    expect(sw.getAttribute('aria-checked')).toBe('true');
    await userEvent.keyboard(' ');
    expect(sw.getAttribute('aria-checked')).toBe('false');
  });
  test('a click on it, or on its label, turns it over', async () => {
    render(<Owned start />);
    const sw = screen.getByRole('switch');
    await userEvent.click(sw);
    expect(sw.getAttribute('aria-checked')).toBe('false');
    await userEvent.click(screen.getByText('Aimanter à la grille'));
    expect(sw.getAttribute('aria-checked')).toBe('true');
  });
  test('disabled: nothing changes', async () => {
    const onChange = vi.fn();
    render(<Switch label="Bientôt" checked disabled onChange={onChange} />);
    await userEvent.click(screen.getByRole('switch', { name: 'Bientôt' }));
    expect(onChange).not.toHaveBeenCalled();
  });
});
