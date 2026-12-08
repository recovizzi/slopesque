// A choice (or a proposition of the gradient) being written: its field and its remove button; in « Choix définis »,
// its picture too (optional): a thumbnail (its round ✕ removes it), the "+" menu (image, GIF, sticker, emoji) opening
// downwards, and a file dropped on the row (the server says when it is not an image). On its left, a handle moves
// the row (pointer drag, or ↑ ↓ on the focused handle: PollForm's useSortable).
import { useRef } from 'react';
import type { StickerView } from '@slopesque/shared';
import {
  Button,
  DropZone,
  Icon,
  IconButton,
  ImageGrid,
  Menu,
  MenuItem,
  Note,
  Popover,
  Pressable,
  SortHandle,
  TextInput,
  Thumb,
  useDismiss,
} from '../../../design';
import type { DraftPic, PollKind } from '../model';

export type MediaKind = 'file' | 'gif' | 'sticker' | 'emoji';
/** Where a picture or an emoji chosen from the menu goes: the GIF and emoji windows open next to the "+" button, an
 *  emoji is written in the field where its caret is. */
export interface MediaTarget {
  anchor: HTMLElement;
  input: HTMLInputElement;
}

interface ChoiceRowProps {
  i: number;
  kind: PollKind;
  text: string;
  pic: DraftPic | null;
  removable: boolean;
  menuOpen: boolean;
  onText: (text: string) => void;
  onMenu: (open: boolean) => void;
  onMedia: (kind: MediaKind, at: MediaTarget) => void;
  onFile: (f: File) => void;
  onRemovePic: () => void;
  onRemove: () => void;
  /** The handle's props (design's `useSortable`): the grip on the row's left moves it. */
  handle: { 'data-sort-handle': number };
}

const anyFile = () => true; // the server checks it, and says when it is not an image

export function ChoiceRow(p: ChoiceRowProps) {
  const input = useRef<HTMLInputElement>(null),
    plus = useRef<HTMLButtonElement>(null);
  const withPics = p.kind === 'choices';
  const pickMedia = (kind: MediaKind) => {
    p.onMenu(false);
    p.onMedia(kind, { anchor: plus.current!, input: input.current! });
  };
  // the row takes a dropped file (contained: the stage around refuses it, dropEffect none)
  return (
    <DropZone
      as="li"
      className="choice-row"
      label="Dépose l'image"
      enabled={withPics}
      contain
      accept={anyFile}
      onFile={p.onFile}
    >
      <SortHandle {...p.handle} label="Déplacer le choix" />
      {withPics &&
        (p.pic ? (
          <Thumb
            className="choice-thumb"
            src={p.pic.src}
            fit={p.pic.kind === 'sticker' ? 'contain' : 'cover'}
            onRemove={p.onRemovePic}
          />
        ) : (
          <Pressable
            className="choice-add"
            title="Ajouter une image (facultatif)"
            aria-label="Ajouter une image"
            onClick={() => p.onMenu(true)}
          >
            <Icon name="file" />
          </Pressable>
        ))}
      <TextInput
        ref={input}
        data-poll="choice"
        data-i={p.i}
        value={p.text}
        maxLength={40}
        placeholder={`${p.kind === 'gradient' ? 'Proposition' : 'Choix'} ${p.i + 1}`}
        autoComplete="off"
        onChange={e => p.onText(e.target.value)}
      />
      {withPics && (
        <Popover
          className="plus-wrap choice-plus"
          open={p.menuOpen}
          onClose={() => p.onMenu(false)}
          trigger={
            <IconButton
              ref={plus}
              icon="plus"
              size="sm"
              label="Image, GIF, sticker ou emoji"
              data-action="choice-plus"
              data-i={p.i}
              aria-haspopup="menu"
              aria-expanded={p.menuOpen}
              onClick={() => p.onMenu(!p.menuOpen)}
            />
          }
        >
          <Menu side="bottom" className="choice-menu">
            <MenuItem icon="file" onClick={() => pickMedia('file')}>
              Image
            </MenuItem>
            <MenuItem icon="gif" onClick={() => pickMedia('gif')}>
              GIF
            </MenuItem>
            <MenuItem icon="sticker" onClick={() => pickMedia('sticker')}>
              Sticker
            </MenuItem>
            <MenuItem icon="smile" onClick={() => pickMedia('emoji')}>
              Emoji
            </MenuItem>
          </Menu>
        </Popover>
      )}
      {p.removable && <IconButton icon="close" size="sm" label="Retirer" onClick={p.onRemove} />}
    </DropZone>
  );
}

/** The room's stickers, under the row whose menu asked for one; closed by Escape, a click elsewhere or « Fermer ». */
export function ChoiceStickers({
  i,
  stickers,
  onPick,
  onClose,
}: {
  i: number;
  stickers: StickerView[];
  onPick: (s: StickerView) => void;
  onClose: () => void;
}) {
  const ref = useRef<HTMLLIElement>(null);
  useDismiss(ref, onClose);
  return (
    <li ref={ref} className="choice-stickers">
      {stickers.length ? (
        <ImageGrid
          items={stickers}
          alt="Sticker"
          title="Mettre ce sticker"
          onPick={onPick}
          itemProps={() => ({ 'data-action': 'choice-sticker-pick', 'data-i': i })}
        />
      ) : (
        <Note tone="alert">
          Aucun sticker dans ce salon pour l'instant : ajoutes-en depuis le chat (+ → Fichier → Sticker).
        </Note>
      )}
      <Button variant="ghost" size="sm" className="choice-stickers-close" onClick={onClose}>
        Fermer
      </Button>
    </li>
  );
}
