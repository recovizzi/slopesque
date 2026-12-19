// Renaming a thing in a small window (a book, a Dessin project): a form Modal with its title (« Renommer le livre »),
// one field (its label: « Titre », « Nom ») holding the current name, « Annuler » then « Renommer ». The name typed
// is cleaned by the owner's rule (`clean`: spaces squeezed, trimmed, cut…); an empty one cannot be kept (« Renommer »
// disabled). Escape, the backdrop and « Annuler » call `onCancel`; « Renommer » or Entrée calls `onRename` with the
// cleaned name; the owner closes it.
// Props: title, label, value, maxLength, clean, onRename, onCancel.
// CSS custom properties: those of Modal.
import { useState } from 'react';
import { Button } from '../primitives/Button';
import { TextInput } from '../primitives/TextInput';
import { Field } from './Field';
import { Modal, ModalButtons } from './Modal';

export interface RenameDialogProps {
  title: string;
  label: string;
  value: string;
  maxLength: number;
  /** The name as kept, from what is typed (empty or null: none). */
  clean: (typed: string) => string | null;
  onRename: (name: string) => void;
  onCancel: () => void;
}

export function RenameDialog({ title, label, value, maxLength, clean, onRename, onCancel }: RenameDialogProps) {
  const [typed, setTyped] = useState(value);
  const next = clean(typed);
  return (
    <Modal
      title={title}
      as="form"
      onClose={onCancel}
      onSubmit={e => {
        e.preventDefault();
        if (next) onRename(next);
      }}
    >
      <Field label={label}>
        <TextInput value={typed} maxLength={maxLength} autoFocus onChange={e => setTyped(e.target.value)} />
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
