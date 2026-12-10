// « Supprimer ta proposition ? » (openspec: add-proposals-app, « Supprimer une proposition »): the confirmation, from
// the list's card or the reader's foot, and the deletion itself (`proposal:remove`). The server says if the 15 minutes
// are over; the proposition goes from everyone's list by the room's event.
import { useState } from 'react';
import { useServerNow } from '../../app/clock';
import { request } from '../../app/net';
import { useStore } from '../../app/store';
import { ConfirmDialog } from '../../design';
import { editMinutesLeft, WORDS } from './model';

/** What the question says of the proposition. */
export interface Doomed {
  id: number;
  title: string;
  at: number;
  /** Its ratings' count. */
  reviews: number;
}

interface Props {
  doomed: Doomed;
  onCancel: () => void;
  /** Deleted (the server said yes). */
  onDeleted: () => void;
}

export function DeleteDialog({ doomed, onCancel, onDeleted }: Props) {
  const now = useServerNow(5000);
  const [busy, setBusy] = useState(false);
  async function run() {
    setBusy(true);
    const r = await request('proposal:remove', { id: doomed.id });
    setBusy(false);
    const st = useStore.getState();
    if (!r.ok) {
      st.fail(r.error);
      return onCancel();
    }
    st.toast(WORDS.deleted, 'ok');
    onDeleted();
  }
  const left = editMinutesLeft(doomed.at, now);
  return (
    <ConfirmDialog
      title="Supprimer ta proposition ?"
      confirm="Supprimer"
      busy={busy}
      onCancel={onCancel}
      onConfirm={() => void run()}
    >
      « {doomed.title} » disparaît pour tout le monde
      {doomed.reviews ? `, avec ${doomed.reviews > 1 ? `ses ${doomed.reviews} avis` : 'son avis'}` : ''}. Possible
      encore {left} min.
    </ConfirmDialog>
  );
}
