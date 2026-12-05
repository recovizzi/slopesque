// The Stickers et emoji app (openspec add-stickers-app): the room's library — its stickers and its emoji, two tabs with
// their counts and limits, « Ajouter » (the file picker; a drop or a paste on the app does the same), the emoji's
// search, a sort per tab, a sheet per picture in place of the grid, the confirmations, the review list of the files to
// add. Its memory, per room: the tab, each tab's order, the sheet open. Offline: its actions greyed, the review dropped.
// The entry point the apps' registry loads on its first opening (features/apps/registry.ts), its own chunk.
import { useRef, useState, type ClipboardEvent } from 'react';
import { LIBRARY_LIMITS, type EmojiView, type StickerView } from '@slopesque/shared';
import { useStore } from '../../app/store';
import { Button, DropZone, EmptyState, FileInput, Note, ScrollArea, Tabs, TextInput, cls } from '../../design';
import { useAppMemory } from '../apps/api';
import { useAppRequest } from '../apps/open';
import { removeItem, renameEmoji } from './actions';
import { asksFirst, LibraryConfirm, type ConfirmAsked } from './Confirms';
import { EmojiGrid, StickerGrid } from './Grids';
import { FIRST_SORTS, pastedImages, sortLibrary, type Sorts } from './model';
import { APP, type LibraryTab } from './open';
import { blocked, ReviewFoot, ReviewList } from './Review';
import { EmojiSheet, StickerSheet } from './Sheets';
import { SortMenu } from './SortMenu';
import { useReview } from './useReview';

const OFFLINE = 'Pas de connexion au serveur.';
const NO_STICKERS: StickerView[] = [],
  NO_EMOJI: EmojiView[] = [];

const Count = ({ n, max }: { n: number; max: number }) => (
  <span className={cls('lib-count', n >= max && 'is-full')}>
    {n}/{max}
  </span>
);

export function StickersApp() {
  const inRoom = useStore(s => !!s.room),
    stickers = useStore(s => s.room?.stickers ?? NO_STICKERS),
    emoji = useStore(s => s.room?.emoji ?? NO_EMOJI),
    members = useStore(s => s.room?.members),
    me = useStore(s => s.account?.id ?? ''),
    online = useStore(s => s.conn === 'ok');
  const [tab, setTab] = useAppMemory<LibraryTab>(APP, 'tab', 'stickers'),
    [sorts, setSorts] = useAppMemory<Sorts>(APP, 'sort', FIRST_SORTS),
    [detail, setDetail] = useAppMemory<string | null>(APP, 'detail', null);
  const [query, setQuery] = useState(''),
    [renaming, setRenaming] = useState<{ name: string; error: string } | null>(null),
    [asked, setAsked] = useState<ConfirmAsked | null>(null),
    [acting, setActing] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  // « Gérer » from the chat: this tab, its grid
  useAppRequest(APP, r => {
    setTab(r.tab);
    setDetail(null);
    setRenaming(null);
  });
  const names = emoji.map(e => e.name);
  const review = useReview(tab, names);
  if (!inRoom || !members)
    return (
      <EmptyState icon="smile" framed>
        Rejoins un salon pour voir ses stickers et ses emoji.
      </EmptyState>
    );

  const off = online ? '' : OFFLINE,
    have = { stickers: stickers.length, emoji: emoji.length };
  const full = { stickers: have.stickers >= LIBRARY_LIMITS.stickers, emoji: have.emoji >= LIBRARY_LIMITS.emoji };
  const adding = online && review.list.length > 0;
  const canAdd = online && !review.busy && !full[tab];
  const addTitle =
    off || (full[tab] ? 'La bibliothèque est pleine' : 'Choisir des images (ou glisse-les, ou colle-les ici)');
  const sticker = tab === 'stickers' ? stickers.find(s => s.id === detail) : undefined,
    emojiOpen = tab === 'emoji' ? emoji.find(e => e.id === detail) : undefined,
    sheet = !adding && (sticker || emojiOpen);
  const people = { members, me };

  const show = (t: LibraryTab) => {
    setTab(t);
    setDetail(null);
    setRenaming(null);
  };
  const open = (id: string | null) => {
    setDetail(id);
    setRenaming(null);
  };
  const take = (files: readonly File[]) => {
    if (online && files.length) void review.add(files);
  };
  const onPaste = (e: ClipboardEvent) => {
    const files = pastedImages(e.clipboardData);
    if (!files.length) return;
    e.preventDefault();
    take(files);
  };

  /** A confirmation's « yes », or a rename of my own emoji at once. */
  async function act(a: ConfirmAsked) {
    setActing(true);
    if (a.what === 'rename') {
      const error = await renameEmoji(a.it.id, a.to);
      if (error) setRenaming({ name: a.to, error });
      else setRenaming(null);
    } else if (await removeItem(a.tab, a.it.id)) setDetail(null);
    setActing(false);
    setAsked(null);
  }
  const ask = (a: ConfirmAsked) => (asksFirst(a, me) ? setAsked(a) : void act(a));

  let body;
  if (adding) body = <ReviewList review={review} taken={names} />;
  else if (sticker) body = <StickerSheet it={sticker} {...people} off={off} onBack={() => open(null)} onAsk={ask} />;
  else if (emojiOpen)
    body = (
      <EmojiSheet
        it={emojiOpen}
        taken={names}
        renaming={renaming}
        onRenaming={setRenaming}
        {...people}
        off={off}
        onBack={() => open(null)}
        onAsk={ask}
      />
    );
  else if (tab === 'stickers')
    body = (
      <StickerGrid
        list={sortLibrary(stickers, sorts.stickers)}
        full={full.stickers}
        onOpen={open}
        {...people}
        canAdd={canAdd}
        onAdd={() => fileRef.current?.click()}
      />
    );
  else
    body = (
      <EmojiGrid
        list={sortLibrary(emoji, sorts.emoji)}
        full={full.emoji}
        query={query}
        onClear={() => setQuery('')}
        onOpen={open}
        {...people}
        canAdd={canAdd}
        onAdd={() => fileRef.current?.click()}
      />
    );

  const sort = <SortMenu tab={tab} order={sorts[tab]} onOrder={o => setSorts(s => ({ ...s, [tab]: o }))} />;
  const tools = !adding && !sheet && (tab === 'emoji' ? emoji.length > 0 : stickers.length > 0);
  return (
    <DropZone
      className="lib"
      label={`Dépose tes images : elles iront dans les ${tab === 'emoji' ? 'emoji' : 'stickers'}`}
      icon={tab === 'emoji' ? 'smile' : 'sticker'}
      enabled={online && !review.busy}
      onFiles={take}
    >
      <div className="lib-frame" tabIndex={-1} onPaste={onPaste} data-library={tab}>
        <div className="lib-head">
          <Tabs
            value={tab}
            onChange={show}
            className="lib-tabs"
            tabs={[
              {
                id: 'stickers',
                label: (
                  <>
                    Stickers <Count n={have.stickers} max={LIBRARY_LIMITS.stickers} />
                  </>
                ),
                title: 'Stickers',
              },
              {
                id: 'emoji',
                label: (
                  <>
                    Emoji <Count n={have.emoji} max={LIBRARY_LIMITS.emoji} />
                  </>
                ),
                title: 'Emoji',
              },
            ]}
          >
            <Button
              size="sm"
              icon="plus"
              className="lib-add"
              disabled={!canAdd}
              title={addTitle}
              onClick={() => fileRef.current?.click()}
            >
              Ajouter
            </Button>
          </Tabs>
          <FileInput ref={fileRef} accept="image/*" multiple onFiles={take} data-library-files />
          {tools && tab === 'emoji' && (
            <div className="lib-tools">
              <TextInput
                type="search"
                className="lib-search"
                placeholder="Chercher un emoji par son nom"
                value={query}
                onChange={e => setQuery(e.target.value)}
                aria-label="Chercher un emoji"
                spellCheck={false}
              />
              {sort}
            </div>
          )}
          {tools && tab === 'stickers' && (
            <div className="lib-tools">
              <Note as="span" className="lib-help">
                Clique un sticker pour l’envoyer ou le supprimer ; glisse ou colle une image ici pour en ajouter.
              </Note>
              {sort}
            </div>
          )}
        </div>
        <ScrollArea className="lib-scroll" viewClassName={cls('lib-body', adding && 'is-adding')}>
          {body}
        </ScrollArea>
        {adding && (
          <ReviewFoot
            review={review}
            why={blocked(review.list, names, have)}
            off={off}
            onSubmit={() => void review.submit()}
          />
        )}
      </div>
      {asked && (
        <LibraryConfirm
          asked={asked}
          busy={acting}
          {...people}
          onConfirm={() => void act(asked)}
          onCancel={() => setAsked(null)}
        />
      )}
    </DropZone>
  );
}
