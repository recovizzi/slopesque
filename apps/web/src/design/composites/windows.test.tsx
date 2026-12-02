// @vitest-environment happy-dom
// The windows of the library and the keyboard (openspec ui-library, « Accessibilité des composants », « Confirmation
// d'une action risquée »): a Modal's focus (first control, kept inside, back to its trigger), its sizes; ConfirmDialog
// (confirm, cancel, Escape); a Menu's arrows and side; Floating's surface (.pop).
import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { Button, ConfirmDialog, Field, Floating, Menu, MenuItem, Modal, ModalButtons, TextInput } from '..';

afterEach(cleanup);

/** A button that opens a window holding `children`; the window closes by its onClose. */
function Opener({ children }: { children: (close: () => void) => React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Règles du jeu</Button>
      {open && children(() => setOpen(false))}
    </>
  );
}

const rules = (close: () => void) => (
  <Modal title="Les règles" closeButton onClose={close} size="lg">
    <p className="modal-text">Le texte.</p>
    <ModalButtons>
      <Button variant="ghost" onClick={close}>
        Plus tard
      </Button>
      <Button onClick={close}>Compris</Button>
    </ModalButtons>
  </Modal>
);

describe('Modal: focus', () => {
  test('on opening: its first control outside the head (not the ✕)', async () => {
    render(<Opener>{rules}</Opener>);
    await userEvent.click(screen.getByRole('button', { name: 'Règles du jeu' }));
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Plus tard' }));
  });
  test('the ✕ when it is the only control; the window itself when it has none', async () => {
    const { unmount } = render(
      <Modal title="Seule" closeButton onClose={vi.fn()}>
        <p>rien</p>
      </Modal>,
    );
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Fermer' }));
    unmount();
    render(
      <Modal title="Vide" onClose={vi.fn()}>
        <p>rien</p>
      </Modal>,
    );
    expect(document.activeElement).toBe(screen.getByRole('dialog', { name: 'Vide' }));
  });
  test('a field with autoFocus keeps it', () => {
    render(
      <Modal title="Renommer" as="form" onClose={vi.fn()}>
        <Button>Avant</Button>
        <Field label="Nom">
          <TextInput autoFocus />
        </Field>
      </Modal>,
    );
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Nom' }));
  });
  test('Tab and Shift+Tab go round inside it', async () => {
    render(<Opener>{rules}</Opener>);
    await userEvent.click(screen.getByRole('button', { name: 'Règles du jeu' }));
    const [close, later, ok] = ['Fermer', 'Plus tard', 'Compris'].map(name => screen.getByRole('button', { name }));
    await userEvent.tab();
    expect(document.activeElement).toBe(ok);
    await userEvent.tab();
    expect(document.activeElement).toBe(close);
    await userEvent.tab({ shift: true });
    expect(document.activeElement).toBe(ok);
    await userEvent.tab({ shift: true });
    expect(document.activeElement).toBe(later);
  });
  test('closed (Escape, its ✕, a button): the focus goes back to its trigger', async () => {
    render(<Opener>{rules}</Opener>);
    const trigger = screen.getByRole('button', { name: 'Règles du jeu' });
    await userEvent.click(trigger);
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(trigger);
    await userEvent.click(trigger);
    await userEvent.click(screen.getByRole('button', { name: 'Fermer' }));
    expect(document.activeElement).toBe(trigger);
    await userEvent.click(trigger);
    await userEvent.click(screen.getByRole('button', { name: 'Compris' }));
    expect(document.activeElement).toBe(trigger);
  });
  test('sizes: sm (none), md, lg', () => {
    const { unmount } = render(rules(vi.fn()));
    expect(screen.getByRole('dialog').className).toBe('modal lg');
    unmount();
    render(
      <Modal title="Code" size="md" className="code-modal" onClose={vi.fn()}>
        x
      </Modal>,
    );
    expect(screen.getByRole('dialog').className).toBe('modal md code-modal');
  });
});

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

describe('Menu', () => {
  const menu = (side?: 'top' | 'bottom') =>
    render(
      <Menu label="Ajouter" side={side} className="choice-menu">
        <MenuItem onClick={vi.fn()}>Image</MenuItem>
        <MenuItem disabled onClick={vi.fn()}>
          GIF
        </MenuItem>
        <MenuItem onClick={vi.fn()}>Sticker</MenuItem>
      </Menu>,
    );
  test('its classes: above its button by default, below with side="bottom"', () => {
    const { unmount } = menu();
    expect(screen.getByRole('menu').className).toBe('menu choice-menu');
    unmount();
    menu('bottom');
    expect(screen.getByRole('menu', { name: 'Ajouter' }).className).toBe('menu bottom choice-menu');
  });
  test('Down, Up, Home, End go through its items, the disabled ones skipped', async () => {
    menu();
    const [image, sticker] = ['Image', 'Sticker'].map(name => screen.getByRole('menuitem', { name }));
    image.focus();
    await userEvent.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(sticker);
    await userEvent.keyboard('{ArrowDown}');
    expect(document.activeElement).toBe(image);
    await userEvent.keyboard('{ArrowUp}');
    expect(document.activeElement).toBe(sticker);
    await userEvent.keyboard('{Home}');
    expect(document.activeElement).toBe(image);
    await userEvent.keyboard('{End}');
    expect(document.activeElement).toBe(sticker);
  });
});

test('Floating: its surface .pop, with its own class', () => {
  const anchor = document.body.appendChild(document.createElement('button'));
  render(
    <Floating anchor={anchor} onClose={vi.fn()} className="gif-pop" role="dialog" aria-label="GIF">
      x
    </Floating>,
  );
  expect(screen.getByRole('dialog', { name: 'GIF' }).className).toBe('pop gif-pop');
  anchor.remove();
});

test("Floating fit: its height its content's, at most maxH", () => {
  const anchor = document.body.appendChild(document.createElement('button'));
  const tall = vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(90);
  const { unmount } = render(
    <Floating anchor={anchor} onClose={vi.fn()} fit maxW={200} maxH={300} role="menu">
      x
    </Floating>,
  );
  expect(screen.getByRole('menu').style.height).toBe('90px');
  unmount();
  render(
    <Floating anchor={anchor} onClose={vi.fn()} fit maxW={200} maxH={60} role="menu">
      x
    </Floating>,
  );
  expect(screen.getByRole('menu').style.height).toBe('60px');
  tall.mockRestore();
  anchor.remove();
});
