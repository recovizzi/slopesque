// What the image viewer does (openspec: add-image-viewer): open on a message's picture, fade out, close; read the
// picture's file once (is it animated? the copy, a download without the server's route); copy it as a PNG turned by
// its quarter turns; download it (the server's file, GET /media/:id/download, update-image-formats; a fallback with
// an older server); open it in a new tab; reply to its message, or react to it with a single emoji. Errors and
// confirmations are Toasts (the viewer hides the chat's note).
import { request } from '../../../app/net';
import { useStore } from '../../../app/store';
import { loadCodes, singleEmoji, type CustomEmoji } from '../../../lib/emoji';
import { localGif } from '../../../lib/gif-cache';
import { react } from '../actions';
import { outgoing } from '../composer/useSend';
import {
  downloadUrl,
  fileName,
  isAnimated,
  mediaId,
  turnedCanvas,
  type DownloadAs,
  type Picture,
  type ViewerPart,
} from './model';

export const REMOVED = "L'image que tu regardais vient d'être retirée : elle n'est plus disponible.";

/** The viewer opens on a message's picture (its own, or its link preview's), in the room I'm in. */
export function openViewer(id: number, part: ViewerPart) {
  const st = useStore.getState();
  if (st.room) st.set({ viewer: { room: st.room.room.key, id, part, leaving: false } });
}
/** It fades out (then closeViewer). */
export function leaveViewer() {
  const v = useStore.getState().viewer;
  if (v && !v.leaving) useStore.getState().set({ viewer: { ...v, leaving: true } });
}
export const closeViewer = () => useStore.getState().set({ viewer: null });

// ------------------------------------------------------------------ its file
const files = new Map<string, Promise<Blob | null>>(); // the last pictures read, by address
/** The picture's file (its large version; a provider's GIF as kept on this device), read once. */
export function fileOf(pic: Picture) {
  let p = files.get(pic.large);
  if (!p) {
    p = (async () => {
      try {
        const url = pic.provider ? await localGif(pic.large) : pic.large;
        const r = await fetch(url, { mode: 'cors', credentials: 'omit' });
        return r.ok ? await r.blob() : null;
      } catch {
        return null;
      }
    })();
    files.set(pic.large, p);
    for (const k of [...files.keys()].slice(0, -3)) files.delete(k); // the 3 last kept
  }
  return p;
}
/** Whether the picture is animated (a provider's GIF always is; ours: its bytes say). */
export async function animatedFile(pic: Picture) {
  if (pic.provider) return true;
  const f = await fileOf(pic);
  return !!f && isAnimated(new Uint8Array(await f.slice(0, 4096).arrayBuffer()));
}

/** The picture as a PNG, turned by `quarter` quarter turns (its first frame when animated). */
async function turnedPng(file: Blob, quarter: number) {
  const bmp = await createImageBitmap(file);
  const plan = turnedCanvas(bmp.width, bmp.height, quarter);
  const canvas = new OffscreenCanvas(plan.width, plan.height),
    g = canvas.getContext('2d')!;
  g.translate(plan.width / 2, plan.height / 2);
  g.rotate(plan.angle);
  g.drawImage(bmp, -bmp.width / 2, -bmp.height / 2);
  bmp.close();
  return canvas.convertToBlob({ type: 'image/png' });
}

// ------------------------------------------------------------------ copy, download, open
/** Copies the picture as a PNG turned by `quarter`: the clipboard is asked at once, in the click (the gesture's
 *  activation must not run out while the file is read and drawn), with the PNG to come. */
export async function copyPicture(pic: Picture, quarter: number) {
  const st = useStore.getState();
  if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write)
    return st.fail('Ce navigateur ne sait pas copier une image : télécharge-la plutôt.');
  const png = fileOf(pic).then(f => {
    if (!f) throw new Error('unreadable');
    return turnedPng(f, quarter);
  });
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
    st.toast('Image copiée');
  } catch {
    const read = await png.then(
      () => true,
      () => false,
    );
    st.fail(
      read
        ? "Le navigateur a refusé la copie : télécharge l'image plutôt."
        : "L'image n'a pas pu être lue pour la copie : réessaie plus tard.",
    );
  }
}

/** The file to download: the server's (its route, its name), else — an older server — the picture as it is (WebP) or
 *  drawn as a PNG here; a provider's GIF from the provider. */
async function download(pic: Picture, as: DownloadAs): Promise<{ blob: Blob; name: string } | null> {
  const id = mediaId(pic.src);
  if (pic.provider || !id) {
    const blob = await fileOf(pic);
    return blob && { blob, name: `slopesque-gif.${as}` };
  }
  try {
    const r = await fetch(downloadUrl(pic.src, as)!, { mode: 'cors', credentials: 'omit' });
    if (r.ok) return { blob: await r.blob(), name: fileName(r.headers.get('content-disposition'), id, as) };
  } catch {
    /* the server's route is missing or down: below */
  }
  const own = await fileOf(pic);
  if (!own || as === 'gif') return null;
  return { blob: as === 'webp' ? own : await turnedPng(own, 0), name: `slopesque-${id}.${as}` };
}
/** Downloads the picture as `as` (never turned nor zoomed), through the viewer's hidden link. */
export async function downloadPicture(pic: Picture, as: DownloadAs, link: HTMLAnchorElement | null) {
  const got = await download(pic, as).catch(() => null);
  if (!got || !link)
    return useStore
      .getState()
      .fail(
        as === 'gif' && !pic.provider
          ? 'Ce serveur ne convertit pas encore les images en GIF : télécharge le WebP.'
          : "L'image n'a pas pu être téléchargée : réessaie plus tard.",
      );
  const href = URL.createObjectURL(got.blob);
  link.href = href;
  link.download = got.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(href), 30_000);
}

export const openInTab = (pic: Picture) => void window.open(pic.large, '_blank', 'noopener,noreferrer');

// ------------------------------------------------------------------ reply, react
/** Sends the viewer's text: a single emoji is a reaction to the picture's message (one I already gave stays), anything
 *  else a reply to it (mentions as in the chat's field, no command). True once it left (the field empties). */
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
  if (emoji) {
    const m = st.room?.chat.messages.find(x => x.id === id);
    if (m?.reactions[emoji]?.includes(st.account?.id ?? '')) {
      st.toast('Tu as déjà mis cette réaction.', 'neutral');
      return true;
    }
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
