// Editing something sent (openspec: add-richtext-app, « Modifier un document envoyé »): the banner a host puts over the
// editor's page, in its profile's words — « Modifier le document envoyé · envoyé à 14:02 · modifiable encore 12 min ·
// tout le salon verra « modifié » » —, « Annuler » (asks first once something changed: the draft set aside comes
// back) and the main action (« Enregistrer »), greyed with its reason.
import { useState } from 'react';
import { Button, ConfirmDialog, Note, Timestamp } from '../../../design';
import { minutesLeft } from '../../../lib/moments';
import type { DocEditorWords } from './profile';

export interface EditBannerProps {
  words: Pick<DocEditorWords, 'actionEditing' | 'edit'>;
  /** When it was sent, until when its save is accepted (ms, the server's clock). */
  at: number;
  until: number;
  /** The server's time now (the host's clock: it runs the countdown). */
  now: number;
  /** The room where it was sent is not this one. */
  elsewhere: boolean;
  changed: boolean;
  reason: string | null;
  busy: boolean;
  onCancel: () => void;
  onSave: () => void;
}

export function EditBanner({
  words,
  at,
  until,
  now,
  elsewhere,
  changed,
  reason,
  busy,
  onCancel,
  onSave,
}: EditBannerProps) {
  const left = minutesLeft(until, now);
  const w = words.edit;
  const [asking, setAsking] = useState(false);
  return (
    <Note as="div" tone={left && !elsewhere ? 'note' : 'alert'} className="rt-banner">
      <span className="rt-banner-text">
        <strong>{w.title}</strong> · {w.sentAt} <Timestamp at={at} /> ·{' '}
        {elsewhere
          ? w.elsewhere
          : left
            ? `modifiable encore ${left} min · ${w.seen}`
            : 'le temps de modification est passé'}
      </span>
      <span className="rt-banner-actions">
        <Button variant="ghost" size="sm" onClick={() => (changed ? setAsking(true) : onCancel())}>
          Annuler
        </Button>
        <Button size="sm" icon="check" disabled={busy} blocked={reason} onClick={onSave}>
          {words.actionEditing}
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
          {w.keep}
        </ConfirmDialog>
      )}
    </Note>
  );
}
