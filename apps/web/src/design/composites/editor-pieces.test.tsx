// @vitest-environment happy-dom
// The text editor's pieces of the library (openspec add-richtext-app, ui-library): IconButton as a toggle (pressed),
// Menu at the right of its button with each item's shortcut, Reader (the large reading window: its head, body, foot,
// its ✕ and Escape), and the editor's icons.
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { Icon, IconButton, Menu, MenuItem, Reader } from '..';

afterEach(cleanup);

describe('IconButton pressed', () => {
  test('aria-pressed only when given', () => {
    expect(renderToStaticMarkup(<IconButton icon="bold" label="Gras" pressed />)).toContain('aria-pressed="true"');
    expect(renderToStaticMarkup(<IconButton icon="bold" label="Gras" pressed={false} />)).toContain(
      'aria-pressed="false"',
    );
    expect(renderToStaticMarkup(<IconButton icon="bold" label="Gras" />)).not.toContain('aria-pressed');
  });
  test('the editor icons are drawn', () => {
    for (const name of ['bold', 'italic', 'listOrdered', 'alignCenter', 'redo'] as const)
      expect(renderToStaticMarkup(<Icon name={name} />)).toMatch(/<svg[^>]*><(path|rect|circle)/);
  });
});

describe('Menu at the right, shortcuts', () => {
  test('side="right" and an item shortcut in a <kbd>', () => {
    const html = renderToStaticMarkup(
      <Menu side="right" label="Listes">
        <MenuItem icon="listBullet" keys="- " onClick={() => {}}>
          Liste à puces
        </MenuItem>
      </Menu>,
    );
    expect(html).toContain('class="menu right"');
    expect(html).toMatch(/Liste à puces<kbd class="menu-keys">- <\/kbd>/);
  });
});

describe('Reader', () => {
  test('a named dialog with its head, body and foot; the ✕ and Escape dismiss it', async () => {
    const onDismiss = vi.fn();
    render(
      <Reader label="Règles" onDismiss={onDismiss} head={<span>Léa · 21:20</span>} foot={<span>Réagir</span>}>
        <p>Le texte</p>
      </Reader>,
    );
    const box = screen.getByRole('dialog', { name: 'Règles' });
    expect(box.querySelector('.reader-head')?.textContent).toContain('Léa · 21:20');
    expect(box.querySelector('.reader-view')?.textContent).toBe('Le texte');
    expect(box.querySelector('.reader-foot')?.textContent).toBe('Réagir');
    await userEvent.click(screen.getByRole('button', { name: 'Fermer' }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
    await userEvent.keyboard('{Escape}');
    expect(onDismiss).toHaveBeenCalledTimes(2);
  });
  test('no foot without one', () => {
    render(
      <Reader label="Règles" onDismiss={() => {}} head="Aperçu">
        <p>x</p>
      </Reader>,
    );
    expect(document.querySelector('.reader-foot')).toBeNull();
  });
});
