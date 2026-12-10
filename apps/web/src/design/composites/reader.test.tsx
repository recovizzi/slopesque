// @vitest-environment happy-dom
// Reader: the large reading window, its head, body and foot.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import { Reader } from '..';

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
