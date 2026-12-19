// ?kit: Modal (sizes sm, md, lg; a form window and its buttons; a tall one, its buttons kept in view), ConfirmDialog (danger, primary, a subject) and RenameDialog; the
// buttons of a window (ModalButtons), on a row, then one under the other where they don't hold on one.
import { useState } from 'react';
import {
  Button,
  ConfirmDialog,
  Field,
  Modal,
  ModalButtons,
  RenameDialog,
  TextInput,
  type ModalSize,
} from '../../../design';
import { KitItem } from '../parts';

export const title = 'Modal, ConfirmDialog, RenameDialog';
export const order = 91;

type Open = ModalSize | 'form' | 'tall' | 'danger' | 'primary' | 'subject' | 'rename' | null;

export default function Modals() {
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);
  const buttons = (
    <ModalButtons>
      <Button variant="ghost">Annuler</Button>
      <Button variant="danger-fill">Supprimer pour tout le salon</Button>
    </ModalButtons>
  );
  return (
    <>
      <div className="kit-row">
        <KitItem label="ModalButtons : une ligne">
          <div className="kit-buttons">{buttons}</div>
        </KitItem>
        <KitItem label="à l’étroit : l’un sous l’autre">
          <div className="kit-buttons is-narrow">{buttons}</div>
        </KitItem>
      </div>
      <div className="kit-row">
        {(['sm', 'md', 'lg'] as const).map(size => (
          <Button key={size} variant="ghost" onClick={() => setOpen(size)}>
            Fenêtre {size}
          </Button>
        ))}
        <Button variant="ghost" onClick={() => setOpen('form')}>
          Fenêtre formulaire
        </Button>
        <Button variant="ghost" onClick={() => setOpen('tall')}>
          Fenêtre haute
        </Button>
        <Button variant="danger" onClick={() => setOpen('danger')}>
          Confirmer (danger)
        </Button>
        <Button variant="ghost" onClick={() => setOpen('primary')}>
          Confirmer (primary)
        </Button>
        <Button variant="ghost" onClick={() => setOpen('subject')}>
          Confirmer (une liste)
        </Button>
        <Button variant="ghost" onClick={() => setOpen('rename')}>
          Renommer
        </Button>
      </div>
      {open === 'rename' && (
        <RenameDialog
          title="Renommer le livre"
          label="Titre"
          value="La forêt  des   lucioles"
          maxLength={120}
          clean={s => s.replace(/\s+/g, ' ').trim()}
          onRename={close}
          onCancel={close}
        />
      )}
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
      {open === 'tall' && (
        <Modal
          as="form"
          title="Nouveau salon"
          size="md"
          closeButton
          onClose={close}
          onSubmit={e => {
            e.preventDefault();
            close();
          }}
          buttons={
            <>
              <Button variant="ghost" onClick={close}>
                Annuler
              </Button>
              <Button type="submit">Créer</Button>
            </>
          }
        >
          <p className="modal-text">Ses boutons restent visibles sous ce qui défile, même dans un panneau bas.</p>
          {['Nom', 'Description', 'Mot de passe', 'Thème', 'Langue', 'Fuseau', 'Invités', 'Durée'].map(label => (
            <Field key={label} label={label}>
              <TextInput />
            </Field>
          ))}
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
      {open === 'subject' && (
        <ConfirmDialog
          title="Retirer 2 salons de ta liste ?"
          confirm="Retirer"
          subject={
            <ul className="modal-list">
              <li>
                <b>Les amis</b> <code>AB12-CD34</code>
              </li>
              <li>
                <b>Le bureau</b> <code>EF56-GH78</code>
              </li>
            </ul>
          }
          onConfirm={close}
          onCancel={close}
        >
          Ils ne sont pas supprimés du serveur : tu pourras les rajouter avec leur clé.
        </ConfirmDialog>
      )}
    </>
  );
}
