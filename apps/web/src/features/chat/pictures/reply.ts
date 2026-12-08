// What the reply bar of a chat picture sends (openspec: add-image-viewer): a reply to the picture's message, or a
// reaction to it with a single emoji (one I already gave: a reply). Errors and confirmations are Toasts.
import { request } from '../../../app/net';
import { useStore } from '../../../app/store';
import { loadCodes, singleEmoji, type CustomEmoji } from '../../../lib/emoji';
import { react } from '../actions';
import { outgoing } from '../composer/useSend';

/** Sends the viewer's text: a single emoji is a reaction to the picture's message — one I already gave is a reply
 *  instead —, anything else a reply to it (mentions as in the chat's field, no command). True once it left (the field
 *  empties). */
export async function replyToPicture(
  id: number,
  text: string,
  custom: CustomEmoji[],
  picked: readonly { id: string; name: string }[],
) {
  await loadCodes();
  const st = useStore.getState();
  if (st.conn !== 'ok') {
    st.fail('Reconnexion en cours : réessaie quand le salon sera de retour.');
    return false;
  }
  const out = outgoing(text, custom, picked),
    emoji = singleEmoji(out.text, custom);
  const given = st.room?.chat.messages.find(x => x.id === id)?.reactions[emoji ?? '']?.includes(st.account?.id ?? '');
  if (emoji && !given) {
    const error = await react(id, emoji, true);
    if (error) st.fail(error);
    else st.toast('Réaction ajoutée');
    return !error;
  }
  const r = await request('chat:send', { ...out, replyTo: id });
  if (!r.ok) {
    st.fail(r.error);
    return false;
  }
  st.toast('Réponse envoyée');
  return true;
}
