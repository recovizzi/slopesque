// What the image viewer does (openspec: add-image-viewer): open on a message's picture, fade out, close; read the
// picture's file once (for the copy); copy it as a PNG turned by the angle shown (any angle; an animation by its first
// picture; a provider's GIF by its link); download it, named here (slopesque-<author>-<date>.<ext>: the viewer knows
// the message) — our picture: the server's file, GET /media/:id/download, update-image-formats, its refusal said as it
// is; a provider's GIF: its standard GIF from the provider —; open it in a new tab; reply to its message, or react to
// it with a single emoji (one I already gave: a reply). Errors and confirmations are Toasts (the viewer hides the
// chat's note).
import { request } from '../../../app/net';
import { useStore } from '../../../app/store';
import { copyText } from '../../../lib/clipboard';
import { loadCodes, singleEmoji, type CustomEmoji } from '../../../lib/emoji';
import { localGif } from '../../../lib/gif-cache';
import { react } from '../actions';
import { outgoing } from '../composer/useSend';
import { downloadUrl, rotatedCanvas, type DownloadAs, type Picture, type ViewerPart } from './model';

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
/** The picture as a PNG, turned by `deg` (its first frame when animated; the corners of a free angle transparent). */
async function turnedPng(file: Blob, deg: number) {
  const bmp = await createImageBitmap(file);
  const plan = rotatedCanvas(bmp.width, bmp.height, deg);
  const canvas = new OffscreenCanvas(plan.width, plan.height),
    g = canvas.getContext('2d')!;
  g.translate(plan.width / 2, plan.height / 2);
  g.rotate(plan.angle);
  g.drawImage(bmp, -bmp.width / 2, -bmp.height / 2);
  bmp.close();
  return canvas.convertToBlob({ type: 'image/png' });
}

// ------------------------------------------------------------------ copy, download, open
/** Copies the picture as a PNG turned by `deg`, the angle shown: the clipboard is asked at once, in the click (the
 *  gesture's activation must not run out while the file is read and drawn), with the PNG to come. A provider's GIF:
 *  its link (its standard GIF, else the file shown), as text — drawn, only its first picture would go. */
export async function copyPicture(pic: Picture, deg: number) {
  const st = useStore.getState();
  if (pic.provider) {
    if (await copyText(pic.original ?? pic.src)) st.toast('Lien du GIF copié');
    else st.fail('Le navigateur a refusé la copie : ouvre le GIF dans un nouvel onglet plutôt.');
    return;
  }
  if (typeof ClipboardItem === 'undefined' || !navigator.clipboard?.write)
    return st.fail('Ce navigateur ne sait pas copier une image : télécharge-la plutôt.');
  const png = fileOf(pic).then(f => {
    if (!f) throw new Error('unreadable');
    return turnedPng(f, deg);
  });
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
    st.toast(pic.animated ? "Image copiée (première image de l'animation)" : 'Image copiée');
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

const UNREACHABLE = "L'image n'a pas pu être téléchargée : réessaie plus tard.";
/** The file to download and its format, or why not: our picture from the server (its route; a refusal or the limit
 *  said as the server says it); a provider's GIF from the provider (else the file shown, kept on this device). */
async function download(pic: Picture, as: DownloadAs): Promise<{ blob: Blob; ext: DownloadAs } | { error: string }> {
  const get = (url: string) => fetch(url, { mode: 'cors', credentials: 'omit' });
  if (pic.provider) {
    try {
      const r = pic.original && as === 'gif' ? await get(pic.original) : null;
      if (r?.ok) return { blob: await r.blob(), ext: 'gif' };
    } catch {
      /* the provider refused: the file shown, below */
    }
    const blob = await fileOf(pic);
    return blob ? { blob, ext: blob.type === 'image/gif' ? 'gif' : 'webp' } : { error: UNREACHABLE };
  }
  const url = downloadUrl(pic.src, as);
  if (!url) return { error: UNREACHABLE };
  const r = await get(url);
  if (r.status === 400 || r.status === 429) return { error: await r.text() };
  if (!r.ok) return { error: UNREACHABLE };
  return { blob: await r.blob(), ext: as };
}
/** Downloads the picture as `as` (never turned nor zoomed), through the viewer's hidden link, named by `name` (its
 *  extension given: slopesque-<author>-<date>.<ext>, model.ts downloadName). */
export async function downloadPicture(
  pic: Picture,
  as: DownloadAs,
  name: (ext: DownloadAs) => string,
  link: HTMLAnchorElement | null,
) {
  const got = await download(pic, as).catch(() => ({ error: UNREACHABLE }));
  if ('error' in got || !link) return useStore.getState().fail('error' in got ? got.error : UNREACHABLE);
  const href = URL.createObjectURL(got.blob);
  link.href = href;
  link.download = name(got.ext);
  link.click();
  setTimeout(() => URL.revokeObjectURL(href), 30_000);
}

export const openInTab = (pic: Picture) => void window.open(pic.large, '_blank', 'noopener,noreferrer');

// ------------------------------------------------------------------ reply, react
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
