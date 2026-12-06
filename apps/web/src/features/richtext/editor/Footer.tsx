// The editor's footer (openspec: add-richtext-app, « Compteur et limite », « Envoyer »; add-proposals-app, « Action
// principale grisée avec sa raison »): the counter (« 1 724 caractères » grey; from 9 000 « 9 640 / 10 000 » orange
// with its meter; over 10 000 red, what is too much marked in the text), « Brouillon gardé sur cet appareil »,
// « Effacer » (asks first), « Aperçu » and the host's main action, in the profile's words — « Envoyer dans le chat »,
// or « Enregistrer » while a document sent is edited —, greyed with its reason (the library's tooltip).
import { useState } from 'react';
import { RICH_DOC_LIMITS } from '@slopesque/shared';
import { Button, cls, ConfirmDialog, Meter } from '../../../design';
import { counter } from '../model';
import type { DocEditorWords } from './profile';

interface Props {
  chars: number;
  words: Pick<DocEditorWords, 'action' | 'actionEditing'>;
  editing: boolean;
  /** Why the main action can't be done now (null: it can). */
  reason: string | null;
  busy: boolean;
  onClear: () => void;
  onPreview: () => void;
  onMain: () => void;
}

export function Footer({ chars, words, editing, reason, busy, onClear, onPreview, onMain }: Props) {
  const [asking, setAsking] = useState(false);
  const c = counter(chars);
  return (
    <footer className="rt-foot">
      <span className={cls('rt-count', `is-${c.tone}`)} aria-live="polite">
        {c.tone !== 'quiet' && (
          <span className="rt-count-meter">
            <Meter
              size="xs"
              value={Math.min(1, chars / RICH_DOC_LIMITS.chars)}
              tone={c.tone === 'over' ? 'danger' : 'warn'}
            />
          </span>
        )}
        {c.text}
      </span>
      <span className="rt-foot-note">
        {editing ? 'Ton brouillon attend à côté' : 'Brouillon gardé sur cet appareil'}
      </span>
      {!editing && (
        <Button variant="ghost" size="sm" icon="trash" disabled={busy} onClick={() => setAsking(true)}>
          Effacer
        </Button>
      )}
      <Button variant="ghost" size="sm" icon="eye" onClick={onPreview}>
        Aperçu
      </Button>
      <Button
        size="sm"
        icon={editing ? 'check' : 'send'}
        className="rt-main"
        disabled={busy}
        aria-disabled={reason ? true : undefined}
        data-tip={reason ?? undefined}
        onClick={() => {
          if (!reason) onMain();
        }}
      >
        {editing ? words.actionEditing : words.action}
      </Button>
      {asking && (
        <ConfirmDialog
          title="Effacer le brouillon ?"
          confirm="Effacer"
          onCancel={() => setAsking(false)}
          onConfirm={() => {
            setAsking(false);
            onClear();
          }}
        >
          Le titre, le texte et les images de ce brouillon seront effacés.
        </ConfirmDialog>
      )}
    </footer>
  );
}
