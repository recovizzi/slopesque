// Editing a document sent (openspec: add-richtext-app, « Modifier un document envoyé »): the banner over the page —
// « Modifier le document envoyé · envoyé à 14:02 · modifiable encore 12 min · tout le salon verra « modifié » » —,
// « Annuler » (asks first once something changed: the draft set aside comes back) and « Enregistrer ».
import { useState } from 'react';
import { useServerNow } from '../../app/hooks';
import { Button, ConfirmDialog, Note, Timestamp } from '../../design';
import { minutesLeft } from './model';
import type { DocEditing } from './open';

interface Props {
  editing: DocEditing;
  /** The room where it was sent is not this one. */
  elsewhere: boolean;
  changed: boolean;
  reason: string | null;
  busy: boolean;
  onCancel: () => void;
  onSave: () => void;
}

export function EditBanner({ editing, elsewhere, changed, reason, busy, onCancel, onSave }: Props) {
  const now = useServerNow(5000);
  const left = minutesLeft(editing.until, now);
  const [asking, setAsking] = useState(false);
  return (
    <Note as="div" tone={left && !elsewhere ? 'note' : 'alert'} className="rt-banner">
      <span className="rt-banner-text">
        <strong>Modifier le document envoyé</strong> · envoyé à <Timestamp at={editing.at} /> ·{' '}
        {elsewhere
          ? 'il est dans un autre salon : reviens-y pour l’enregistrer'
          : left
            ? `modifiable encore ${left} min · tout le salon verra « modifié »`
            : 'le temps de modification est passé'}
      </span>
      <span className="rt-banner-actions">
        <Button variant="ghost" size="sm" onClick={() => (changed ? setAsking(true) : onCancel())}>
          Annuler
        </Button>
        <Button
          size="sm"
          icon="check"
          disabled={busy}
          aria-disabled={reason ? true : undefined}
          data-tip={reason ?? undefined}
          onClick={() => {
            if (!reason) onSave();
          }}
        >
          Enregistrer
        </Button>
      </span>
      {asking && (
        <ConfirmDialog
          title="Abandonner les changements ?"
          confirm="Abandonner"
          onCancel={() => setAsking(false)}
          onConfirm={() => {
            setAsking(false);
            onCancel();
          }}
        >
          Le document envoyé reste tel quel ; ton brouillon revient.
        </ConfirmDialog>
      )}
    </Note>
  );
}
