// The room's stickers and emoji as pictures (openspec add-book-app, « Insérer »): the window « Insérer » opens in the
// drawing editor of the Dessin and of a book's page (the editor's `InsertPlugin`, given by each host: `ROOM_PICTURES`).
// The room's stickers — the chat's library, « Gérer » opening the Stickers et emoji app — or the panel's emoji window;
// what is picked is given as a file, kept with the work like any picture: a sticker's picture or a custom emoji's read
// from its address, any other emoji drawn (emoji-picture.ts); null when it can't be read (the editor says it). The
// window closes at once.
import { useRoomEmoji, useRoomStickers } from '../../app/session';
import { Button, Floating, ImageGrid, Note, Panel, PanelHead, ScrollArea } from '../../design';
import { fetchBlob } from '../../lib/fetch-blob';
import { openLibrary } from '../stickers/open';
import { emojiPicture } from './emoji-picture';
import { EmojiPicker } from './emoji/EmojiPicker';

/** What the window offers to pick. */
export type PictureKind = 'sticker' | 'emoji';

export interface PicturePickerProps {
  kind: PictureKind;
  /** The button that asked: the window opens next to it. */
  anchor: HTMLElement;
  /** The picture picked (its file), or null when it can't be read. */
  onPick(picture: Blob | null): void;
  onClose(): void;
}

/** The room's stickers, next to the button that asked. */
function Stickers({ anchor, onClose, onPick }: { anchor: HTMLElement; onClose(): void; onPick(src: string): void }) {
  const stickers = useRoomStickers();
  return (
    <Floating anchor={anchor} onClose={onClose} maxW={340} fit portal>
      <Panel pad="sm" className="picture-stickers">
        <PanelHead
          title="Stickers du salon"
          aside={
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                onClose();
                openLibrary('stickers');
              }}
            >
              Gérer
            </Button>
          }
        />
        {stickers.length ? (
          <ScrollArea className="picture-stickers-list">
            <ImageGrid items={stickers} alt="Sticker" title="Insérer ce sticker" onPick={s => onPick(s.src)} />
          </ScrollArea>
        ) : (
          <Note align="center">
            Aucun sticker pour l’instant : ajoute-en dans l’application Stickers et emoji (Gérer).
          </Note>
        )}
      </Panel>
    </Floating>
  );
}

/** A sticker of the room or an emoji, picked as a picture. */
export function PicturePicker({ kind, anchor, onPick, onClose }: PicturePickerProps) {
  const custom = useRoomEmoji();
  /** The window closed, then the picture given once read (null: it can't be). */
  const give = (picture: Promise<Blob | null>) => {
    onClose();
    void picture.then(onPick);
  };
  if (kind === 'sticker') return <Stickers anchor={anchor} onClose={onClose} onPick={src => give(fetchBlob(src))} />;
  return (
    <EmojiPicker
      anchor={anchor}
      onClose={onClose}
      onPick={e => {
        const name = /^:([a-z0-9_]+):$/.exec(e)?.[1];
        const own = name ? custom.find(c => c.name === name) : undefined;
        give(own ? fetchBlob(own.url) : name ? Promise.resolve(null) : emojiPicture(e));
      }}
    />
  );
}

/** The pickers of the drawing editor's « Insérer » (its `InsertPlugin`): a sticker of the room, an emoji. */
export const ROOM_PICTURES: { kinds: readonly PictureKind[]; Picker: typeof PicturePicker } = {
  kinds: ['sticker', 'emoji'],
  Picker: PicturePicker,
};
