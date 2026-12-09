// What the library shows (the Stickers et emoji app's memory, per room): the tab, each tab's order, the sheet open, and
// the rename in progress on it. Changing the tab or the sheet always drops the rename.
import { useState } from 'react';
import { useAppSlot } from '../apps/api';
import { useAppRequest } from '../apps/open';
import { DETAIL, SORT, TAB } from './memory';
import { APP, type LibraryTab } from './open';

/** An emoji's new name being typed on its sheet, and why it was refused. */
export type Renaming = { name: string; error: string } | null;

export function useLibraryView() {
  const [tab, setTab] = useAppSlot(TAB),
    [sorts, setSorts] = useAppSlot(SORT),
    [detail, setDetail] = useAppSlot(DETAIL);
  const [renaming, setRenaming] = useState<Renaming>(null);
  /** The sheet of picture `id` (null: the grid), no rename in progress. */
  const open = (id: string | null) => {
    setDetail(id);
    setRenaming(null);
  };
  /** Tab `t`, its grid. */
  const show = (t: LibraryTab) => {
    setTab(t);
    open(null);
  };
  // « Gérer » from the chat: this tab, its grid
  useAppRequest(APP, r => show(r.tab));
  return { tab, sorts, setSorts, detail, renaming, setRenaming, open, show };
}

export type LibraryView = ReturnType<typeof useLibraryView>;
