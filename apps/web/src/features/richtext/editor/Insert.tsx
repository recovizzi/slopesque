// The pickers the editor opens (picks.ts): the chat's GIF window, its emoji window, the room's stickers (« Gérer »
// opens the Stickers et emoji app), next to the button that asked; what is picked goes at the caret, or in place of
// the media whose « Remplacer » asked: its menu under the button (Image — a file —, GIF, Sticker, as the profile has
// them), then the file chooser or the picker.
import type { Editor } from '@tiptap/core';
import { useRef } from 'react';
import { Button, FileInput, Floating, FloatingMenu, ImageGrid, MenuItem, Note, PanelHead } from '../../../design';
import { EmojiPicker } from '../../pickers/emoji/EmojiPicker';
import { GifPicker } from '../../pickers/gifs/GifPicker';
import { openLibrary } from '../../stickers/open';
import { addEmoji, addGif, addImages, addSticker } from './media';
import { useWriting } from './parts';
import { usePicks } from './picks';
import { useRoomStickers } from './room';

export function Insert({ editor }: { editor: Editor }) {
  const file = useRef<HTMLInputElement>(null),
    replaced = useRef<number | null>(null);
  return (
    <>
      <Picker editor={editor} onImage={at => ((replaced.current = at), file.current?.click())} />
      <FileInput
        ref={file}
        accept="image/*"
        aria-label="Image de remplacement"
        onFiles={f => {
          if (replaced.current !== null) void addImages(editor, f.slice(0, 1), replaced.current, true);
        }}
      />
    </>
  );
}

function Picker({ editor, onImage }: { editor: Editor; onImage: (at: number) => void }) {
  const { pick, ask: askPick, end: endPick } = usePicks();
  const stickers = useRoomStickers();
  const { parts } = useWriting();
  if (!pick) return null;
  const { anchor, at } = pick;
  if (pick.kind === 'replace' && at !== null)
    return (
      <FloatingMenu anchor={anchor} onClose={endPick} label="Remplacer par" className="rt-replace-menu">
        <MenuItem icon="image" onClick={() => (endPick(), onImage(at))}>
          Image
        </MenuItem>
        {parts.gifs && (
          <MenuItem icon="gif" onClick={() => askPick('gif', anchor, at)}>
            GIF
          </MenuItem>
        )}
        {parts.stickers && (
          <MenuItem icon="sticker" onClick={() => askPick('sticker', anchor, at)}>
            Sticker
          </MenuItem>
        )}
      </FloatingMenu>
    );
  if (pick.kind === 'gif')
    return (
      <GifPicker
        anchor={pick.anchor}
        onClose={endPick}
        onPick={g => {
          endPick();
          addGif(editor, g, pick.at);
        }}
      />
    );
  if (pick.kind === 'emoji')
    return (
      <EmojiPicker
        anchor={pick.anchor}
        onClose={endPick}
        onPick={e => {
          endPick();
          addEmoji(editor, e);
        }}
      />
    );
  if (pick.kind !== 'sticker') return null;
  return (
    <Floating anchor={pick.anchor} onClose={endPick} maxW={340} portal surface className="rt-stickers">
      <PanelHead
        title="Stickers du salon"
        aside={
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              endPick();
              openLibrary('stickers');
            }}
          >
            Gérer
          </Button>
        }
      />
      {stickers.length ? (
        <ImageGrid
          items={stickers}
          alt="Sticker"
          title="Mettre ce sticker dans le document"
          onPick={st => {
            endPick();
            addSticker(editor, st, pick.at);
          }}
        />
      ) : (
        <Note tone="alert">Aucun sticker pour l'instant : ajoute-en dans l'application Stickers et emoji (Gérer).</Note>
      )}
    </Floating>
  );
}
