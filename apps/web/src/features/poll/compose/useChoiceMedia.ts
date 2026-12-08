// A choice's picture in « Choix définis », chosen from its "+" menu or dropped on its row: an image file (sent,
// converted for the poll), a GIF (a link to its provider, as in the chat: the GIF window with the recent ones and
// favourites shared with the chat), a sticker of the room; or an emoji, written in the choice's text at the caret.
// The GIF and emoji windows are the chat's (<GifPicker>, <EmojiPicker>), rendered by PollForm while `gif` / `emoji`
// say which choice they are for; so is the hidden file field (`file`, its ref: given, not returned, the object
// returned holds no ref and is read while rendering).
import { useRef, useState, type Dispatch, type RefObject, type SetStateAction } from 'react';
import type { StickerView } from '@slopesque/shared';
import { upload } from '../../../app/upload';
import { useStore } from '../../../app/store';
import { pushRecentGif, type Gif } from '../../chat/gifs/model';
import type { MediaTarget } from './ChoiceRow';
import { atRow, insertAt, setChoice, setPic, type Draft, type DraftPic } from '../model';

const MAX_TEXT = 40; // a choice's field (maxLength)

export function useChoiceMedia(
  file: RefObject<HTMLInputElement | null>,
  onDraft: Dispatch<SetStateAction<Draft>>,
  onNote: (s: string) => void,
) {
  const fileFor = useRef<number | null>(null);
  // the windows open, with the choice (its row's key) and the "+" they are next to
  const [gif, setGif] = useState<({ key: number } & MediaTarget) | null>(null),
    [emoji, setEmoji] = useState<({ key: number } & MediaTarget) | null>(null);

  /** A choice's picture, on its row (`key`: the row, wherever it is by then). */
  const put = (key: number, pic: DraftPic) => onDraft(d => atRow(d, key, (x, i) => setPic(x, i, pic)));
  /** An image file for a choice: sent, then shown on its row. */
  async function sendFile(key: number, f: File) {
    const r = await upload('poll', f);
    if (!r.ok) {
      onNote(r.error);
      return;
    }
    onNote('');
    put(key, { kind: 'image', src: r.value.url, w: r.value.w, h: r.value.h, mediaId: r.value.id });
  }

  return {
    /** The hidden file field's change (+ → Image). */
    async onFile(f: File | undefined) {
      const key = fileFor.current;
      if (f && key !== null) await sendFile(key, f);
    },
    sendFile,
    sticker: (key: number, s: StickerView) =>
      put(key, { kind: 'sticker', src: s.src, w: s.w, h: s.h, stickerId: s.id }),
    pickFile(key: number) {
      fileFor.current = key;
      file.current?.click();
    },
    /** The GIF window's choice, if open. */
    gif,
    pickGif: (key: number, at: MediaTarget) => setGif({ key, ...at }),
    closeGif: () => setGif(null),
    /** A GIF picked: the recent ones (shared with the chat), the choice's picture. */
    chooseGif(key: number, g: Gif) {
      const st = useStore.getState();
      st.setDevice({ gifRecent: pushRecentGif(st.device.gifRecent, g) });
      put(key, { kind: 'gif', src: g.url, w: g.w, h: g.h, gif: g });
    },
    /** The emoji window's choice, if open (several emoji in a row). */
    emoji,
    pickEmoji: (key: number, at: MediaTarget) => setEmoji({ key, ...at }),
    closeEmoji: () => setEmoji(null),
    /** An emoji picked: written in the choice's text at the caret. */
    insertEmoji(key: number, input: HTMLInputElement, emo: string) {
      const r = insertAt(
        input.value,
        input.selectionStart ?? input.value.length,
        input.selectionEnd ?? input.value.length,
        emo,
        MAX_TEXT,
      );
      onDraft(d => atRow(d, key, (x, i) => setChoice(x, i, r.text)));
      requestAnimationFrame(() => {
        input.focus();
        input.setSelectionRange(r.caret, r.caret);
      });
    },
  };
}
