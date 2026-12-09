// The Stickers et emoji app (openspec add-stickers-app): the room's library — its stickers and its emoji, two tabs with
// their counts and limits, « Ajouter » (the file picker; a drop or a paste on the app does the same), the emoji's
// search, a sort per tab, a sheet per picture in place of the grid, the confirmations, the review list of the files to
// add. Its memory, per room: the tab, each tab's order, the sheet open. Offline: its actions greyed, the review dropped.
// The entry point the apps' registry loads on its first opening (features/apps/registry.ts), its own chunk.
import { useState } from 'react';
import { LIBRARY_LIMITS, type EmojiView, type StickerView } from '@slopesque/shared';
import { useStore } from '../../app/store';
import { OFFLINE } from '../../lib/text';
import { DropZone, EmptyState, ScrollArea, cls } from '../../design';
import { LibraryConfirm } from './Confirms';
import { LibraryHead } from './Head';
import { LibraryBody } from './LibraryBody';
import { blocked, ReviewFoot } from './Review';
import { SortMenu } from './SortMenu';
import { useLibraryAsk } from './useLibraryAsk';
import { useLibraryAdd } from './useLibraryAdd';
import { useLibraryView } from './useLibraryView';
import { useReview } from './useReview';

const NO_STICKERS: StickerView[] = [],
  NO_EMOJI: EmojiView[] = [];

export function StickersApp() {
  const stickers = useStore(s => s.room?.stickers ?? NO_STICKERS),
    emoji = useStore(s => s.room?.emoji ?? NO_EMOJI),
    members = useStore(s => s.room?.members),
    me = useStore(s => s.account?.id ?? ''),
    online = useStore(s => s.conn === 'ok');
  const view = useLibraryView(),
    { tab } = view;
  const [query, setQuery] = useState('');
  const names = emoji.map(e => e.name);
  const review = useReview(tab, names);
  const { fileRef, take, onPaste, pick } = useLibraryAdd(review, online);
  const { asked, acting, act, ask, cancel } = useLibraryAsk(view, me);
  if (!members)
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
  const sheet = (tab === 'stickers' ? stickers : emoji).some(it => it.id === view.detail);
  const people = { members, me };
  const sort = <SortMenu tab={tab} order={view.sorts[tab]} onOrder={o => view.setSorts(s => ({ ...s, [tab]: o }))} />;
  return (
    <DropZone
      className="lib"
      label={`Dépose tes images : elles iront dans les ${tab === 'emoji' ? 'emoji' : 'stickers'}`}
      icon={tab === 'emoji' ? 'smile' : 'sticker'}
      enabled={online && !review.busy}
      onFiles={take}
    >
      <div className="lib-frame" tabIndex={-1} onPaste={onPaste} data-library={tab}>
        <LibraryHead
          tab={tab}
          onTab={view.show}
          have={have}
          canAdd={canAdd}
          addTitle={addTitle}
          onAdd={pick}
          onFiles={take}
          fileRef={fileRef}
          query={query}
          onQuery={setQuery}
          showTools={!adding && !sheet && have[tab] > 0}
          sort={sort}
        />
        <ScrollArea className="lib-scroll" viewClassName={cls('lib-body', adding && 'is-adding')}>
          <LibraryBody
            {...{ view, stickers, emoji, off, full, canAdd, query, ...people }}
            review={adding ? review : null}
            onQuery={setQuery}
            onPick={pick}
            onAsk={ask}
          />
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
        <LibraryConfirm asked={asked} busy={acting} {...people} onConfirm={() => void act(asked)} onCancel={cancel} />
      )}
    </DropZone>
  );
}
