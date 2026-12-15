// The home's small windows (openspec add-book-app, « Accueil »): renaming a book, and deleting one for good — no
// bin; an online book is said to leave the books' domain too (« Il sera aussi retiré de <domaine> »: F-017, F-149b);
// its `.mph` backups in the downloads stay.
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
  domain,
  busy = false,
  onDelete,
  onCancel,
}: {
  title: string;
  /** Its copy is online (it leaves the books' domain too). */
  online: boolean;
  /** The books' domain (`livres.example.org`), null when the server says none. */
  domain: string | null;
  /** Its copy being withdrawn. */
  busy?: boolean;
  onDelete: () => void;
  onCancel: () => void;
}) {
  return (
    <ConfirmDialog
      title="Supprimer ce livre ?"
      confirm="Supprimer"
      tone="danger"
      busy={busy}
      subject={<b>{title}</b>}
      onConfirm={onDelete}
      onCancel={onCancel}
    >
      C’est définitif : pas de corbeille.
      {online && ` Il est en ligne : il sera aussi retiré de ${domain ?? 'son domaine des livres'}.`} Ses sauvegardes
      .mph dans Téléchargements restent.
    </ConfirmDialog>
  );
}
