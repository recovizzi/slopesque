// What the library's scroll area holds: the review of the files to add, else a picture's sheet, else the grid of the tab.
import type { EmojiView, MemberView, StickerView } from '@slopesque/shared';
import { EmojiGrid, StickerGrid } from './Grids';
import { sortLibrary } from './model';
import type { ConfirmAsked } from './Confirms';
import { ReviewList } from './Review';
import { EmojiSheet, StickerSheet } from './Sheets';
import type { Review } from './useReview';
import type { LibraryView } from './useLibraryView';

interface Props {
  view: LibraryView;
  review: Review | null;
  stickers: readonly StickerView[];
  emoji: readonly EmojiView[];
  members: readonly MemberView[];
  me: string;
  off: string;
  full: { stickers: boolean; emoji: boolean };
  canAdd: boolean;
  query: string;
  onQuery: (query: string) => void;
  onPick: () => void;
  onAsk: (a: ConfirmAsked) => void;
}

/** `review` is given while files wait to be added (it then replaces everything else). */
export function LibraryBody({ view, review, stickers, emoji, members, me, off, full, canAdd, query, ...on }: Props) {
  const { tab, detail, renaming, sorts, open } = view;
  const taken = emoji.map(e => e.name);
  const people = { members, me };
  if (review) return <ReviewList review={review} taken={taken} />;
  const sticker = tab === 'stickers' ? stickers.find(s => s.id === detail) : undefined,
    emojiOpen = tab === 'emoji' ? emoji.find(e => e.id === detail) : undefined;
  if (sticker) return <StickerSheet it={sticker} {...people} off={off} onBack={() => open(null)} onAsk={on.onAsk} />;
  if (emojiOpen)
    return (
      <EmojiSheet
        it={emojiOpen}
        taken={taken}
        renaming={renaming}
        onRenaming={view.setRenaming}
        {...people}
        off={off}
        onBack={() => open(null)}
        onAsk={on.onAsk}
      />
    );
  if (tab === 'stickers')
    return (
      <StickerGrid
        list={sortLibrary(stickers, sorts.stickers)}
        full={full.stickers}
        onOpen={open}
        {...people}
        canAdd={canAdd}
        onAdd={on.onPick}
      />
    );
  return (
    <EmojiGrid
      list={sortLibrary(emoji, sorts.emoji)}
      full={full.emoji}
      query={query}
      onClear={() => on.onQuery('')}
      onOpen={open}
      {...people}
      canAdd={canAdd}
      onAdd={on.onPick}
    />
  );
}
