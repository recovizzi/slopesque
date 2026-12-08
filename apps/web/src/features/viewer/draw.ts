// The viewer's pencil (openspec add-draw-app, chat-activity « Modifier une image dans Dessin depuis la visionneuse »):
// the picture's file read (its large version; a provider's GIF as kept on this device: actions.ts fileOf), the viewer
// faded out, then Dessin opened by the apps' one mechanism with the picture, the angle it was viewed at and a name
// (« Image de Léa »), and its source's return path, if any (a chat picture's: chat/pictures/draw.ts).
import { useStore } from '../../app/store';
import type { ReturnPath } from '../apps/open';
import { openInDraw } from '../draw/app/request';
import { fileOf } from './actions';
import type { Picture } from './model';

export const DRAW_WORDS = {
  unreadable: "L'image n'a pas pu être lue pour Dessin : réessaie plus tard.",
};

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
