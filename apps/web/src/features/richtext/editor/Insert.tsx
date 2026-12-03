// The pickers the editor opens (picks.ts): the chat's GIF window, its emoji window, the room's stickers (« Gérer »
// opens the Stickers et emoji app), next to the button that asked; what is picked goes at the caret, or in place of
// the media whose « Remplacer » asked.
import type { Editor } from '@tiptap/core';
import { useStore } from '../../../app/store';
import { Button, Floating, ImageGrid, Note, PanelHead } from '../../../design';
import { EmojiPicker } from '../../chat/emoji/EmojiPicker';
import { GifPicker } from '../../chat/gifs/GifPicker';
import { openLibrary } from '../../stickers/open';
import { addEmoji, addGif, addSticker } from './media';
import { endPick, usePick } from './picks';

const NONE: never[] = [];

export function Insert({ editor }: { editor: Editor }) {
  const pick = usePick(s => s.pick);
  const stickers = useStore(s => s.room?.stickers ?? NONE);
  if (!pick) return null;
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
    <Floating anchor={pick.anchor} onClose={endPick} maxW={340} portal className="rt-stickers">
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
