// « Enregistrer une version » (openspec add-book-app, « Enregistrement et versions »; also Ctrl+S): its name, optional
// — empty, the version is named by its date (« Version du 10 déc., 18:03 ») —; Enter saves; « Enregistrer » waits
// for the save and never saves twice.
import { NAME_MAX } from '@slopesque/book';
import { useRef, useState } from 'react';
import { useStore } from '../../../../app/store';
import { Button, Field, Modal, ModalButtons, TextInput, useNow } from '../../../../design';
import { asStorageError } from '../../storage';
import type { VersionInfo, VersionsApi } from './api';
import { defaultVersionName } from './model';

/** A version's name at most (packages/book VersionRecordSchema). */
export const VERSION_NAME_MAX = NAME_MAX;

export interface SaveVersionDialogProps {
  api: Pick<VersionsApi, 'save'>;
  onSaved: (v: VersionInfo) => void;
  onCancel: () => void;
}

export function SaveVersionDialog({ api, onSaved, onCancel }: SaveVersionDialogProps) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const saving = useRef(false);
  const now = useNow(30_000);
  const save = () => {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    api.save(name.trim() || defaultVersionName(Date.now())).then(onSaved, e => {
      saving.current = false;
      setBusy(false);
      useStore.getState().fail(asStorageError(e).message);
    });
  };
  return (
    <Modal
      title="Enregistrer une version"
      size="sm"
      as="form"
      onClose={onCancel}
      onSubmit={e => {
        e.preventDefault();
        save();
      }}
    >
      <Field label="Nom (facultatif)">
        <TextInput
          value={name}
          maxLength={VERSION_NAME_MAX}
          placeholder={defaultVersionName(now)}
          autoFocus
          onChange={e => setName(e.target.value)}
        />
      </Field>
      <ModalButtons>
        <Button variant="ghost" onClick={onCancel}>
          Annuler
        </Button>
        <Button type="submit" busy={busy} busyText="Enregistrement…">
          Enregistrer
        </Button>
      </ModalButtons>
    </Modal>
  );
}
