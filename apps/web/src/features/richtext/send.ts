// « Send what was written », shared by the hosts of the editor (the Texte riche app: `doc:post` / `doc:edit`; the
// Propositions: `proposal:post` / `proposal:edit`): the final document read from the editor, sent by the host's own
// request; a refusal toasted, else the reader left and the success said. The host keeps what is its own (its busy
// flag, the draft emptied, the edit ended).
import type { RichDoc } from '@slopesque/shared';
import { useStore } from '../../app/store';
import { leaveReader } from './reader/store';

/** True once sent (the document is then the room's); false when the editor is gone or the server said no. */
export async function sendDoc(
  handle: { final(): { doc: RichDoc } } | null,
  send: (doc: RichDoc) => Promise<{ ok: true } | { ok: false; error: string }>,
  done: string,
): Promise<boolean> {
  if (!handle) return false;
  const r = await send(handle.final().doc);
  const st = useStore.getState();
  if (!r.ok) {
    st.fail(r.error);
    return false;
  }
  leaveReader();
  st.toast(done, 'ok');
  return true;
}
