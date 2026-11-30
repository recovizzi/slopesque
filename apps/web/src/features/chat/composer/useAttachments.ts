// Pictures in the chat (openspec: chat-activity, Images et stickers): a file chosen (+ → Fichier), dropped or pasted
// (update-image-formats: its format read from its bytes, refused by name) becomes an image (sent with the message), a
// sticker (kept in the room's library) or a custom emoji of the room (its name asked); a sticker of the library or a
// GIF chosen. The picture then waits above the field, to go with a text or alone (or as a screamer).
import { useState, type RefObject } from 'react';
import { IMAGE_ERRORS, type GifRef } from '@slopesque/shared';
import { request, upload } from '../../../app/net';
import { useStore } from '../../../app/store';
import { NAME, suggestName, type CustomEmoji } from '../../../lib/emoji';
import { fits, heavyAsItIs, heavyRefusal, refusal, sniffFile } from '../../../lib/image-file';

interface Picked {
  file: File;
  url: string;
  w: number;
  h: number;
  /** The browser shows it (a HEIC or a TIFF can't be: sent as it is, the server reads it). */
  preview: boolean;
  error: string;
}
/** A picture waiting above the field: an image not sent yet (sent with the message), a sticker of the room, a GIF. */
export type Attach =
  | { kind: 'image'; file: File; url: string; w: number; h: number; preview: boolean }
  | { kind: 'sticker'; id: string; src: string; w: number; h: number }
  | { kind: 'gif'; gif: GifRef };

/** A dropped or pasted picture while editing a message: refused (openspec add-message-edit, update-image-formats). */
export const EDITING_PICTURE_NOTE =
  "Pendant une modification, seuls les emoji s'ajoutent : envoie l'image dans un nouveau message.";

/** A file read as a picture (its format from its bytes, its size), or why it can't be one — past 50 MB, an animation
 *  or a picture the browser can't show is refused at once (nothing can lighten it: update-image-formats). */
async function read(file: File): Promise<Picked> {
  const url = URL.createObjectURL(file);
  const sniffed = await sniffFile(file);
  const refused = refusal(sniffed) ?? heavyAsItIs(file, sniffed); // too heavy, and nothing could lighten it
  if (refused || !sniffed || 'refused' in sniffed)
    return { file, url, w: 0, h: 0, preview: false, error: refused ?? '' };
  const img = new Image();
  img.src = url;
  try {
    await img.decode();
  } catch {
    // a format the browser can't show goes without its preview; any other, unreadable, is broken
    // (too heavy, it can't be lightened either: refused for its weight)
    const unseen = sniffed.format === 'heic' || sniffed.format === 'tiff';
    const error = !unseen ? IMAGE_ERRORS.unreadable : fits(file) ? '' : heavyRefusal(file.size);
    return { file, url, w: 0, h: 0, preview: false, error };
  }
  return { file, url, w: img.naturalWidth, h: img.naturalHeight, preview: true, error: '' };
}

export function useAttachments(inputRef: RefObject<HTMLInputElement | null>, custom: CustomEmoji[]) {
  const set = useStore(s => s.set);
  const [attach, setAttach] = useState<Attach | null>(null),
    [sending, setSending] = useState(false);
  const [picked, setPicked] = useState<Picked | 'loading' | null>(null);
  const [naming, setNaming] = useState<string | null>(null),
    [nameError, setNameError] = useState('');
  const [stickers, setStickers] = useState(false);

  /** The picture chosen waits above the field (the one before it let go). */
  function attachIt(a: Attach) {
    setAttach(old => {
      if (old?.kind === 'image' && old.url !== (a.kind === 'image' ? a.url : '')) URL.revokeObjectURL(old.url);
      return a;
    });
    setStickers(false);
    set({ note: '' });
    requestAnimationFrame(() => inputRef.current?.focus());
  }
  const dropAttach = () =>
    setAttach(old => {
      if (old?.kind === 'image') URL.revokeObjectURL(old.url);
      return null;
    });
  const cancelPick = () => {
    setPicked(null);
    setNaming(null);
  };

  async function choose(file: File) {
    setStickers(false);
    setNaming(null);
    set({ note: '' });
    setPicked('loading');
    setPicked(await read(file));
  }

  /** The file chosen becomes an image (waiting), a sticker (kept in the room's library, then waiting) or an emoji. */
  async function use(as: 'image' | 'sticker' | 'emoji') {
    if (!picked || picked === 'loading' || picked.error) return;
    if (as === 'emoji' && (!naming || !NAME.test(naming))) {
      setNameError('De 2 à 24 caractères : minuscules sans accent, chiffres et _.');
      return;
    }
    if (as === 'emoji' && custom.some(c => c.name === naming)) {
      setNameError(`:${naming}: existe déjà dans le salon.`);
      return;
    }
    const p = picked;
    if (as === 'image') {
      cancelPick();
      attachIt({ kind: 'image', file: p.file, url: p.url, w: p.w, h: p.h, preview: p.preview }); // sent with the message
      return;
    }
    setPicked('loading');
    const up = await upload(as, p.file);
    if (!up.ok) return setPicked({ ...p, error: up.error });
    if (as === 'sticker') {
      const r = await request('sticker:add', { mediaId: up.value.id, send: false });
      if (!r.ok) return setPicked({ ...p, error: r.error });
      URL.revokeObjectURL(p.url);
      cancelPick();
      attachIt({ kind: 'sticker', id: r.value.id, src: r.value.src, w: r.value.w, h: r.value.h });
      return;
    }
    const r = await request('emoji:add', { name: naming ?? '', mediaId: up.value.id });
    if (!r.ok) return setPicked({ ...p, error: r.error });
    URL.revokeObjectURL(p.url);
    cancelPick();
  }

  return {
    attach,
    sending,
    setSending,
    attachIt,
    dropAttach,
    picked,
    choose,
    use,
    cancelPick,
    naming,
    nameError,
    /** The emoji's name, being typed (null: back to the choice). */
    setNaming: (v: string | null) => {
      setNaming(v);
      setNameError('');
    },
    /** « Emoji »: a name suggested from the file's. */
    nameIt: () => {
      if (picked && picked !== 'loading') {
        setNaming(
          suggestName(
            picked.file.name,
            custom.map(c => c.name),
          ),
        );
        setNameError('');
      }
    },
    stickers,
    setStickers,
  };
}
export type Attachments = ReturnType<typeof useAttachments>;
