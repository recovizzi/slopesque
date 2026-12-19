// The home's small windows (openspec add-book-app, « Accueil »): renaming a book, and deleting one for good — no
// bin; an online book is said to leave the books' domain too (« Il sera aussi retiré de <domaine> »: F-017, F-149b;
// its previews sent elsewhere may stay); its `.mph` backups in the downloads stay.
import { NAME_MAX } from '@slopesque/book';
import { ConfirmDialog, RenameDialog as Rename } from '../../../design';
import { PREVIEWS_ELSEWHERE } from '../publish';

/** A book's title at most (the model's name). */
export const TITLE_MAX = NAME_MAX;
/** A title as kept: spaces squeezed, trimmed, cut to its length. */
export const cleanTitle = (s: string) => s.replace(/\s+/g, ' ').trim().slice(0, TITLE_MAX);

/** « Renommer le livre »: its title, cleaned. */
export const RenameDialog = (p: { title: string; onRename: (title: string) => void; onCancel: () => void }) => (
  <Rename
    title="Renommer le livre"
    label="Titre"
    value={p.title}
    maxLength={TITLE_MAX}
    clean={cleanTitle}
    onRename={p.onRename}
    onCancel={p.onCancel}
  />
);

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
      {online &&
        ` Il est en ligne : il sera aussi retiré de ${domain ?? 'son domaine des livres'}. ${PREVIEWS_ELSEWHERE}`}{' '}
      Ses sauvegardes .mph dans Téléchargements restent.
    </ConfirmDialog>
  );
}
