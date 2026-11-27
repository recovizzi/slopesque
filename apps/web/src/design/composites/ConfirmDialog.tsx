// The confirmation of a risky action, in place of the browser's confirm() (openspec ui-library, « Confirmation d'une
// action risquée »): a small Modal (`alertdialog`, a form) with its title (the question), its consequence (children,
// in `.modal-text`), « Annuler » then the action. Escape, the backdrop and « Annuler » call `onCancel`; the action
// (it submits the window) calls `onConfirm`; the owner closes it in both cases. The focus opens on « Annuler » (the
// safe choice) and goes back to the button that opened it.
// Props: title, children, confirm (the action's label: « Terminer la partie »), tone (`danger`, the default: a red
// button; `primary`), busy (the action waits for the server: disabled), subject (what the action acts on, above the
// consequence: the rooms to remove, in a `.modal-list`), onConfirm, onCancel, className (placement, e2e).
// CSS custom properties: those of Modal.
import type { ReactNode } from 'react';
import { Button } from '../primitives/Button';
import { Modal, ModalButtons } from './Modal';

export interface ConfirmDialogProps {
  title: string;
  children: ReactNode;
  confirm: string;
  tone?: 'danger' | 'primary';
  busy?: boolean;
  subject?: ReactNode;
  onConfirm: () => void;
  onCancel: () => void;
  className?: string;
}

export function ConfirmDialog({
  title,
  children,
  confirm,
  tone = 'danger',
  busy,
  subject,
  onConfirm,
  onCancel,
  className,
}: ConfirmDialogProps) {
  return (
    <Modal
      as="form"
      role="alertdialog"
      title={title}
      className={className}
      onClose={onCancel}
      onSubmit={e => {
        e.preventDefault();
        if (!busy) onConfirm();
      }}
    >
      {subject}
      <p className="modal-text">{children}</p>
      <ModalButtons>
        <Button variant="ghost" onClick={onCancel}>
          Annuler
        </Button>
        <Button type="submit" variant={tone === 'danger' ? 'danger-fill' : 'primary'} disabled={busy} aria-busy={busy}>
          {confirm}
        </Button>
      </ModalButtons>
    </Modal>
  );
}
