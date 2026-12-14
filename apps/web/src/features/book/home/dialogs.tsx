// The home's small windows (openspec add-book-app, « Accueil »): renaming a book, and deleting one for good — no
// bin; an online book is said to leave the books' domain too; its `.mph` backups in the downloads stay.
import { useState } from 'react';
import { Button, ConfirmDialog, Field, Modal, ModalButtons, TextInput } from '../../../design';

/** A book's title at most. */
export const TITLE_MAX = 120;
/** A title as kept: spaces squeezed, trimmed, cut to its length. */
export const cleanTitle = (s: string) => s.replace(/\s+/g, ' ').trim().slice(0, TITLE_MAX);

export function RenameDialog({
  title,
  onRename,
  onCancel,
}: {
  title: string;
  onRename: (title: string) => void;
  onCancel: () => void;
}) {
  const [typed, setTyped] = useState(title);
  const next = cleanTitle(typed);
  return (
    <Modal
      title="Renommer le livre"
      as="form"
      onClose={onCancel}
      onSubmit={e => {
        e.preventDefault();
        if (next) onRename(next);
      }}
    >
      <Field label="Titre">
        <TextInput value={typed} maxLength={TITLE_MAX} autoFocus onChange={e => setTyped(e.target.value)} />
      </Field>
      <ModalButtons>
        <Button variant="ghost" onClick={onCancel}>
          Annuler
        </Button>
        <Button type="submit" disabled={!next}>
          Renommer
        </Button>
      </ModalButtons>
    </Modal>
  );
}

export function DeleteDialog({
  title,
  online,
  onDelete,
  onCancel,
}: {
  title: string;
  /** Its copy is online (it leaves the books' domain too). */
  online: boolean;
  onDelete: () => void;
  onCancel: () => void;
}) {
  return (
    <ConfirmDialog
      title="Supprimer ce livre ?"
      confirm="Supprimer"
      tone="danger"
      subject={<b>{title}</b>}
      onConfirm={onDelete}
      onCancel={onCancel}
    >
      C’est définitif : pas de corbeille.
      {online && ' Il est en ligne : il sera aussi retiré du domaine des livres.'} Ses sauvegardes .mph dans
      Téléchargements restent.
    </ConfirmDialog>
  );
}
