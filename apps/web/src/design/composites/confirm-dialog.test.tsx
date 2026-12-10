// @vitest-environment happy-dom
// ConfirmDialog: a risky action asked for first, « Annuler » focused.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, test, vi } from 'vitest';
import { ConfirmDialog } from '..';

describe('ConfirmDialog', () => {
  const ask = () => {
    const onConfirm = vi.fn(),
      onCancel = vi.fn();
    render(
      <ConfirmDialog
        title="Terminer la partie ?"
        confirm="Terminer la partie"
        onConfirm={onConfirm}
        onCancel={onCancel}
      >
        Les joueurs encore en jeu sont classés selon leurs jetons.
      </ConfirmDialog>,
    );
    return { onConfirm, onCancel, dialog: screen.getByRole('alertdialog', { name: 'Terminer la partie ?' }) };
  };
  test('its title, its consequence, « Annuler » focused, the action in red', () => {
    const { dialog } = ask();
    expect(dialog.textContent).toContain('classés selon leurs jetons');
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Annuler' }));
    expect(screen.getByRole('button', { name: 'Terminer la partie' }).className).toBe('btn danger-fill');
  });
  test('subject: what the action acts on, above the consequence', () => {
    render(
      <ConfirmDialog
        title="Retirer ce salon de ta liste ?"
        confirm="Retirer"
        subject={<ul className="modal-list">{<li>Les amis</li>}</ul>}
        onConfirm={() => undefined}
        onCancel={() => undefined}
      >
        Il n'est pas supprimé du serveur.
      </ConfirmDialog>,
    );
    const list = document.querySelector('.modal-list')!;
    expect(list.nextElementSibling?.className).toBe('modal-text');
    expect(list.previousElementSibling?.tagName).toBe('H2');
  });
  test('the action confirms', async () => {
    const { onConfirm, onCancel } = ask();
    await userEvent.click(screen.getByRole('button', { name: 'Terminer la partie' }));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    expect(onCancel).not.toHaveBeenCalled();
  });
  test('« Annuler », Escape and the backdrop cancel', async () => {
    const { onConfirm, onCancel } = ask();
    await userEvent.click(screen.getByRole('button', { name: 'Annuler' }));
    await userEvent.keyboard('{Escape}');
    await userEvent.click(document.querySelector('.modal-backdrop')!);
    expect(onCancel).toHaveBeenCalledTimes(3);
    expect(onConfirm).not.toHaveBeenCalled();
  });
  test('tone="primary": a plain button; busy: the action waits', async () => {
    const onConfirm = vi.fn();
    render(
      <ConfirmDialog
        title="Continuer ?"
        confirm="Continuer"
        tone="primary"
        busy
        onConfirm={onConfirm}
        onCancel={vi.fn()}
      >
        x
      </ConfirmDialog>,
    );
    const go = screen.getByRole('button', { name: 'Continuer' });
    expect(go.className).toBe('btn');
    expect(go.hasAttribute('disabled')).toBe(true);
    await userEvent.click(go);
    expect(onConfirm).not.toHaveBeenCalled();
  });
});
