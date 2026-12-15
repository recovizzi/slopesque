// @vitest-environment happy-dom
// Modal: its focus, its sizes, its buttons, closing by Escape, its ✕ or its backdrop.
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { Button, ConfirmDialog, Field, Floating, Modal, ModalButtons, TextInput } from '..';

afterEach(() => {
  vi.restoreAllMocks();
});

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

describe('ModalButtons', () => {
  /** Each button as wide as its label (8 px a letter, 32 px of padding), the row `width` wide, a gap of 8 px. */
  let width = 0;
  const resized: (() => void)[] = [];
  beforeEach(() => {
    resized.length = 0;
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
      return { width: (this.textContent ?? '').length * 8 + 32 } as DOMRect;
    });
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => width);
    vi.spyOn(window, 'getComputedStyle').mockReturnValue({ columnGap: '8px' } as CSSStyleDeclaration);
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(private readonly f: () => void) {
          resized.push(() => this.f());
        }
        observe() {}
        disconnect() {}
      },
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  const row = () => document.querySelector('.modal-buttons')!;
  const buttons = (
    <ModalButtons>
      <Button variant="ghost">Annuler</Button>
      <Button variant="danger-fill">Supprimer pour tout le salon</Button>
    </ModalButtons>
  );

  test('on a row while they hold, one under the other once they no longer do, and back', () => {
    width = 400; // 88 + 8 + 256 = 352
    render(buttons);
    expect(row().classList.contains('is-stacked')).toBe(false);
    width = 300;
    resized.forEach(f => f());
    expect(row().classList.contains('is-stacked')).toBe(true);
    width = 360;
    resized.forEach(f => f());
    expect(row().classList.contains('is-stacked')).toBe(false);
  });

  test("a ConfirmDialog's buttons stack by themselves; « Annuler » stays first for the keyboard", () => {
    width = 280;
    render(
      <ConfirmDialog
        title="Supprimer ce sticker ?"
        confirm="Supprimer pour tout le salon"
        onConfirm={vi.fn()}
        onCancel={vi.fn()}
      >
        Il disparaîtra aussi des anciens messages.
      </ConfirmDialog>,
    );
    expect(row().classList.contains('is-stacked')).toBe(true);
    expect([...row().querySelectorAll('button')].map(b => b.textContent)).toEqual([
      'Annuler',
      'Supprimer pour tout le salon',
    ]);
  });
});

describe('Modal', () => {
  const open = (onClose = vi.fn(), escape?: boolean) => {
    render(
      <Modal title="Retirer ce salon ?" onClose={onClose} closeButton escape={escape}>
        <p>Il n'est pas supprimé du serveur.</p>
        <ModalButtons>
          <Button onClick={() => undefined}>Retirer</Button>
        </ModalButtons>
      </Modal>,
    );
    return onClose;
  };
  test('a dialog named by its title', () => {
    open();
    expect(screen.getByRole('dialog', { name: 'Retirer ce salon ?' }).getAttribute('aria-modal')).toBe('true');
  });
  test('Escape closes it', async () => {
    const onClose = open();
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
  test('a click outside it (its backdrop) closes it; a click inside does not', async () => {
    const onClose = open();
    await userEvent.click(screen.getByText("Il n'est pas supprimé du serveur."));
    await userEvent.click(screen.getByRole('button', { name: 'Retirer' }));
    expect(onClose).not.toHaveBeenCalled();
    await userEvent.click(document.querySelector('.modal-backdrop')!);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
  test('its ✕ closes it', async () => {
    const onClose = open();
    await userEvent.click(screen.getByRole('button', { name: 'Fermer' }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
  test('escape={false}: Escape is left to its owner', async () => {
    const onClose = open(vi.fn(), false);
    await userEvent.keyboard('{Escape}');
    expect(onClose).not.toHaveBeenCalled();
  });
  test('`buttons`: kept under the scrolling body, in the form, in their order; the body knows it has a foot', async () => {
    const submit = vi.fn((e: React.FormEvent) => e.preventDefault());
    render(
      <Modal
        title="Nouveau"
        as="form"
        onClose={vi.fn()}
        onSubmit={submit}
        buttons={
          <>
            <Button variant="ghost">Annuler</Button>
            <Button type="submit">Créer</Button>
          </>
        }
      >
        <Field label="Titre">
          <TextInput autoFocus />
        </Field>
      </Modal>,
    );
    const create = screen.getByRole('button', { name: 'Créer' });
    const body = document.querySelector('.modal-body')!;
    expect(body.contains(create)).toBe(false);
    expect(body.classList.contains('has-foot')).toBe(true);
    expect(create.closest('.modal-foot > .modal-buttons')).not.toBeNull();
    expect(create.closest('form')).toBe(screen.getByRole('dialog'));
    expect([...document.querySelectorAll('.modal-foot button')].map(b => b.textContent)).toEqual(['Annuler', 'Créer']);
    expect(document.activeElement).toBe(screen.getByRole('textbox', { name: 'Titre' }));
    await userEvent.click(create);
    expect(submit).toHaveBeenCalledTimes(1);
  });
  test('without `buttons`: no foot', () => {
    open();
    expect(document.querySelector('.modal-foot')).toBeNull();
    expect(document.querySelector('.modal-body')!.classList.contains('has-foot')).toBe(false);
  });
  test('Escape closes only the window above: a Floating over the Modal closes, the Modal stays open', async () => {
    const floating = vi.fn();
    const anchor = document.body.appendChild(document.createElement('button'));
    const onClose = open();
    render(
      <Floating anchor={anchor} onClose={floating}>
        GIF
      </Floating>,
    );
    await userEvent.keyboard('{Escape}');
    expect(floating).toHaveBeenCalledTimes(1);
    expect(onClose).not.toHaveBeenCalled();
    anchor.remove();
  });
});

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
