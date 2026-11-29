// The « + » of the chat's field: Fichier (an image, a sticker or an emoji from a file), Sticker (the room's library),
// GIF (the GIF window) and Emoji (the picker, writing at the caret). Closed by Escape or a click elsewhere. While I edit
// a message (openspec: add-message-edit), only Emoji: the others are disabled, their tooltip says why.
import type { Ref } from 'react';
import { IconButton, Menu, MenuItem, Popover } from '../../../design';

interface PlusMenuProps {
  open: boolean;
  onOpen: (open: boolean) => void;
  /** The « + » itself: where the GIF and emoji windows open. */
  plusRef: Ref<HTMLButtonElement>;
  onFile: () => void;
  onSticker: () => void;
  onGif: () => void;
  onEmoji: () => void;
  /** A message being edited: no picture added. */
  editing?: boolean;
}

/** Why Fichier, Sticker and GIF are disabled while editing. */
export const ONLY_EMOJI =
  "Pendant une modification, seuls les emoji s'ajoutent : une image, un sticker ou un GIF part dans un nouveau message.";

export function PlusMenu({ open, onOpen, plusRef, onFile, onSticker, onGif, onEmoji, editing }: PlusMenuProps) {
  const off = editing ? { disabled: true, tip: ONLY_EMOJI } : {};
  const item = (f: () => void) => () => {
    onOpen(false);
    f();
  };
  return (
    <Popover
      open={open}
      onClose={() => onOpen(false)}
      trigger={
        <IconButton
          ref={plusRef}
          icon="plus"
          label="Fichier, sticker, GIF, emoji"
          aria-haspopup="menu"
          aria-expanded={open}
          onClick={() => onOpen(!open)}
        />
      }
    >
      <Menu>
        <MenuItem icon="file" onClick={item(onFile)} {...off}>
          Fichier
        </MenuItem>
        <MenuItem icon="sticker" onClick={item(onSticker)} {...off}>
          Sticker
        </MenuItem>
        <MenuItem icon="gif" onClick={item(onGif)} {...off}>
          GIF
        </MenuItem>
        <MenuItem icon="smile" onClick={item(onEmoji)}>
          Emoji
        </MenuItem>
      </Menu>
    </Popover>
  );
}
