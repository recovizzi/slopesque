// « Insérer » on a book's page (openspec add-book-app, « Insérer »; the Dessin's tool, its pickers given by the host:
// host.ts `InsertPlugin`): the room's stickers — the chat's library, « Gérer » opening the Stickers et emoji app — and
// the panel's emoji window. What is picked goes to the editor as a file, kept with the book like any picture: a
// sticker's picture or a custom emoji's read from its address, any other emoji drawn (emoji-picture.ts). A picture
// that can't be read is said; the window closes at once.
import { useRoomEmoji, useRoomStickers } from '../../../app/session';
import { Button, Floating, ImageGrid, Note, Panel, PanelHead, ScrollArea } from '../../../design';
import { fetchBlob } from '../../../lib/fetch-blob';
import type { InsertPickerProps, InsertPlugin } from '../../draw/editor';
import { EmojiPicker } from '../../pickers';
import { openLibrary } from '../../stickers/open';
import { emojiPicture } from './emoji-picture';
import { usePageText } from './text';

export const UNREADABLE = 'Cette image ne se lit pas.';

/** The room's stickers, next to the button that asked. */
function Stickers({ anchor, onClose, onPick }: { anchor: HTMLElement; onClose(): void; onPick(src: string): void }) {
  const stickers = useRoomStickers();
  return (
    <Floating anchor={anchor} onClose={onClose} maxW={340} fit portal>
      <Panel pad="sm" className="mph-stickers">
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
          <ScrollArea className="mph-stickers-list">
            <ImageGrid
              items={stickers}
              alt="Sticker"
              title="Mettre ce sticker sur la page"
              onPick={s => onPick(s.src)}
            />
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

function BookPicker({ kind, anchor, onPick, onClose }: InsertPickerProps) {
  const { say } = usePageText();
  const custom = useRoomEmoji();
  /** The window closed, then the picture given once read (or why not, said). */
  const give = (picture: Promise<Blob | null>) => {
    onClose();
    void picture.then(p => (p ? onPick(p) : say(UNREADABLE)));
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

/** A page's « Insérer »: a sticker of the room, an emoji. */
export const BOOK_INSERT: InsertPlugin = { kinds: ['sticker', 'emoji'], Picker: BookPicker };
