// The home's windows (openspec add-draw-app, « Accueil et projets », « Nouveau projet »): renaming a project,
// deleting one (confirmed), and — the 10 taken — choosing the one to delete before a new one is made, the least
// recently opened proposed; cancelled, nothing is made nor deleted.
import { useState } from 'react';
import { Button, Choice, ConfirmDialog, Field, Modal, ModalButtons, TextInput, useNow } from '../../../design';
import { MAX_PROJECTS, leastRecent, type ProjectMeta } from './storage';
import { NAME_MAX, cleanName, layersLabel, openedAgo } from './model';

export function RenameDialog({
  name,
  onRename,
  onCancel,
}: {
  name: string;
  onRename: (name: string) => void;
  onCancel: () => void;
}) {
  const [typed, setTyped] = useState(name);
  const next = cleanName(typed);
  return (
    <Modal
      title="Renommer le projet"
      as="form"
      onClose={onCancel}
      onSubmit={e => {
        e.preventDefault();
        if (next) onRename(next);
      }}
    >
      <Field label="Nom">
        <TextInput value={typed} maxLength={NAME_MAX} autoFocus onChange={e => setTyped(e.target.value)} />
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

export const DeleteDialog = ({
  name,
  onDelete,
  onCancel,
}: {
  name: string;
  onDelete: () => void;
  onCancel: () => void;
}) => (
  <ConfirmDialog title={`Supprimer « ${name} » ?`} confirm="Supprimer" onConfirm={onDelete} onCancel={onCancel}>
    Il sera supprimé de cet appareil.
  </ConfirmDialog>
);

/** The 10 projects taken: which one to delete (the least recently opened chosen first). */
export function FullDialog({
  projects,
  onDelete,
  onCancel,
}: {
  projects: readonly ProjectMeta[];
  onDelete: (id: string) => void;
  onCancel: () => void;
}) {
  const now = useNow(60_000);
  const [chosen, setChosen] = useState(() => leastRecent(projects)?.id ?? null);
  const list = [...projects].sort((a, b) => a.openedAt - b.openedAt); // the least recently opened first
  return (
    <ConfirmDialog
      title={`${MAX_PROJECTS} projets au plus`}
      confirm="Supprimer et continuer"
      className="dw-full"
      subject={
        <div className="dw-full-list" role="group" aria-label="Projet à supprimer">
          {list.map(p => (
            <Choice
              key={p.id}
              title={p.name}
              help={`${openedAgo(p.openedAt, now)} · ${layersLabel(p.layers)}`}
              selected={p.id === chosen}
              onClick={() => setChosen(p.id)}
            />
          ))}
        </div>
      }
      onConfirm={() => chosen && onDelete(chosen)}
      onCancel={onCancel}
    >
      Le projet choisi sera supprimé de cet appareil.
    </ConfirmDialog>
  );
}
