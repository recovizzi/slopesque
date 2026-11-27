// ?kit: Modal (sizes sm, md, lg; a form window and its buttons) and ConfirmDialog (danger, primary).
import { useState } from 'react';
import { Button, ConfirmDialog, Field, Modal, ModalButtons, TextInput, type ModalSize } from '../../../design';

export const title = 'Modal, ConfirmDialog';
export const order = 91;

type Open = ModalSize | 'form' | 'danger' | 'primary' | null;

export default function Modals() {
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);
  return (
    <>
      <div className="kit-row">
        {(['sm', 'md', 'lg'] as const).map(size => (
          <Button key={size} variant="ghost" onClick={() => setOpen(size)}>
            Fenêtre {size}
          </Button>
        ))}
        <Button variant="ghost" onClick={() => setOpen('form')}>
          Fenêtre formulaire
        </Button>
        <Button variant="danger" onClick={() => setOpen('danger')}>
          Confirmer (danger)
        </Button>
        <Button variant="ghost" onClick={() => setOpen('primary')}>
          Confirmer (primary)
        </Button>
      </div>
      {(open === 'sm' || open === 'md' || open === 'lg') && (
        <Modal title={`Une fenêtre ${open}`} size={open} closeButton onClose={close}>
          <p className="modal-text">
            Le focus va à son premier contrôle, reste en elle (Tab, Maj+Tab) et revient au bouton qui l'a ouverte.
          </p>
        </Modal>
      )}
      {open === 'form' && (
        <Modal
          as="form"
          title="Renommer le salon"
          onClose={close}
          onSubmit={e => {
            e.preventDefault();
            close();
          }}
        >
          <Field label="Nom (facultatif)">
            <TextInput defaultValue="Les amis" autoFocus />
          </Field>
          <ModalButtons>
            <Button variant="ghost" onClick={close}>
              Annuler
            </Button>
            <Button type="submit">Enregistrer</Button>
          </ModalButtons>
        </Modal>
      )}
      {(open === 'danger' || open === 'primary') && (
        <ConfirmDialog
          title={open === 'danger' ? 'Terminer la partie ?' : 'Passer à la manche suivante ?'}
          confirm={open === 'danger' ? 'Terminer la partie' : 'Continuer'}
          tone={open}
          onConfirm={close}
          onCancel={close}
        >
          {open === 'danger'
            ? 'Les joueurs encore en jeu sont classés selon leurs jetons.'
            : 'Les réponses de cette manche sont gardées.'}
        </ConfirmDialog>
      )}
    </>
  );
}
