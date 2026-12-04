// « Modifier dans Dessin » on an image of the document (openspec add-draw-app, richtext-app « Modifier une image dans
// Dessin »): the image's file read (its large version when the server has one, else the one shown — still on the
// device while it uploads), its node given a slot (a token: positions move, the slot follows the node wherever it goes,
// a table's cell too, and stays on what replaces it), then Dessin opened by the apps' one mechanism with the return
// path « Remplacer l'image du document »: the drawing put in the slot's place through « Remplacer »'s own way (its
// size, alignment and caption kept; « Envoi… », then the server's picture; refused, the image before comes back and
// the refusal is said). The slot gone — the image removed, the draft cleared, the document sent, the app closed —:
// « L'image n'est plus dans le document. », the drawing staying in Dessin. Texte riche stays open meanwhile (the apps
// stay mounted), its draft kept as it changes.
import type { Editor } from '@tiptap/core';
import { useStore } from '../../../app/store';
import type { ReturnPath } from '../../apps/open';
import { mediaRoute } from '../../chat/viewer/model';
import { openInDraw } from '../../draw/app/request';
import { addImage, findSlot } from './media';

export const DRAW_WORDS = {
  gone: 'L’image n’est plus dans le document.',
  unreadable: 'L’image n’a pas pu être lue pour Dessin : réessaie plus tard.',
  done: 'Image du document remplacée',
};

/** The image's file: its large version, else the one shown (a server's picture, or the device's while it uploads). */
async function fileOf(src: string): Promise<Blob | null> {
  const get = async (url: string) => {
    try {
      const r = await fetch(url, url.startsWith('blob:') ? {} : { mode: 'cors', credentials: 'omit' });
      return r.ok ? await r.blob() : null;
    } catch {
      return null;
    }
  };
  const large = mediaRoute(src, 'full');
  return (large && (await get(large))) || get(src);
}

/** The drawing in place of the slot's media: « Remplacer »'s way (media.ts addImage); its refusal, or null. */
export function replacePath(editor: Editor, slot: string): ReturnPath {
  return {
    label: 'Remplacer l’image du document',
    icon: 'richText',
    async deliver(file) {
      const at = editor.isDestroyed ? null : findSlot(editor.state.doc, slot);
      if (!at) return DRAW_WORDS.gone;
      const type = file.type || 'image/webp';
      const named = new File([file], `dessin.${type.split('/')[1] ?? 'webp'}`, { type });
      const error = await addImage(editor, named, at.pos, true);
      if (error) return error;
      if (editor.isDestroyed || !findSlot(editor.state.doc, slot)) return DRAW_WORDS.gone;
      useStore.getState().toast(DRAW_WORDS.done, 'ok');
      return null;
    },
  };
}

/** « Modifier dans Dessin » on the image at `pos`: its slot set (not a step of the history; the one it has kept),
 *  its file read, Dessin opened on it — its drawing to come back in its place. */
export async function editInDraw(editor: Editor, pos: number) {
  const node = editor.state.doc.nodeAt(pos);
  if (node?.type.name !== 'media' || node.attrs.kind !== 'image' || !node.attrs.src) return;
  const slot = typeof node.attrs.slot === 'string' ? node.attrs.slot : crypto.randomUUID();
  if (slot !== node.attrs.slot)
    editor.view.dispatch(
      editor.state.tr.setNodeMarkup(pos, undefined, { ...node.attrs, slot }).setMeta('addToHistory', false),
    );
  const image = await fileOf(String(node.attrs.src));
  if (!image) return useStore.getState().fail(DRAW_WORDS.unreadable);
  const caption = typeof node.attrs.caption === 'string' ? node.attrs.caption.trim() : '';
  openInDraw({ image, rotation: 0, name: caption || 'Image du document', back: replacePath(editor, slot) });
}
