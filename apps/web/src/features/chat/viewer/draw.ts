// The viewer's pencil (openspec add-draw-app, chat-activity « Modifier une image dans Dessin depuis la visionneuse »):
// the picture's file read (its large version; a provider's GIF as kept on this device: actions.ts fileOf), the viewer
// faded out, then Dessin opened by the apps' one mechanism with the picture, the angle it was viewed at and a name
// (« Image de Léa »), and its source's return path, if any — a chat picture's: « Répondre à Léa avec ce dessin »
// (« Répondre avec ce dessin » for a picture of mine) sends the drawing into the room's chat, a picture in reply to
// that message — refused in words, the drawing staying in Dessin, when the message is gone, the room left, the
// connection down.
import { request } from '../../../app/net';
import { upload } from '../../../app/upload';
import { useStore } from '../../../app/store';
import type { ReturnPath } from '../../apps/open';
import { openInDraw } from '../../draw/app/request';
import { fileOf } from './actions';
import type { Picture } from './model';

export const DRAW_WORDS = {
  unreadable: "L'image n'a pas pu être lue pour Dessin : réessaie plus tard.",
  gone: "Le message de l'image n'est plus là.",
  elsewhere: "Reviens dans le salon de l'image pour lui répondre.",
  offline: 'Reconnexion en cours : réessaie quand le salon sera de retour.',
  sent: 'Dessin envoyé en réponse',
};

/** Where the picture is: its room, its message, its author's name (null: mine, or someone the room no longer knows). */
export interface DrawnFrom {
  room: string;
  id: number;
  author: string | null;
  mine: boolean;
}

/** The drawing sent into the chat of `from.room`, a picture in reply to its message; its refusal in words, or null. */
export function replyPath({ room, id, author }: DrawnFrom): ReturnPath {
  return {
    label: author ? `Répondre à ${author} avec ce dessin` : 'Répondre avec ce dessin',
    icon: 'reply',
    done: DRAW_WORDS.sent,
    async deliver(file) {
      const st = useStore.getState();
      if (st.room?.room.key !== room) return DRAW_WORDS.elsewhere;
      const m = st.room.chat.messages.find(x => x.id === id);
      if (!m || m.kind === 'removed') return DRAW_WORDS.gone;
      if (st.conn !== 'ok') return DRAW_WORDS.offline;
      const up = await upload('chat', file);
      if (!up.ok) return up.error;
      const r = await request('chat:media', { mediaId: up.value.id, text: '', replyTo: id, mentions: [] });
      return r.ok ? null : r.error;
    },
  };
}

/** The drawing's name: « Image de Léa », « Mon image » (null: a picture of someone the room no longer knows). */
export const drawName = (author: string | null, mine: boolean) =>
  author ? `Image de ${author}` : mine ? 'Mon image' : null;

/** The pencil: the picture read, the viewer left (`leave`: its fade), Dessin opened on it at `angle` (°), named, with
 *  its source's return path (null: none, the drawing stays in Dessin). */
export async function editInDraw(
  pic: Picture,
  angle: number,
  { name, back }: { name: string | null; back: ReturnPath | null },
  leave: () => void,
) {
  const image = await fileOf(pic);
  if (!image) return useStore.getState().fail(DRAW_WORDS.unreadable);
  leave();
  openInDraw({ image, rotation: angle, name, back });
}
