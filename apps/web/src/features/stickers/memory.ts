// What the Stickers et emoji app keeps in its app's memory (features/apps/api.ts, appSlot).
import { appSlot } from '../apps/api';
import { isRecord, isString, orNull } from '../apps/guards';
import { FIRST_SORTS, ORDERS, type Sorts } from './model';
import { APP, type LibraryTab } from './open';

const isTab = (v: unknown): v is LibraryTab => v === 'stickers' || v === 'emoji';

/** The order of each tab, one of the orders of that tab. */
export const isSorts = (v: unknown): v is Sorts =>
  isRecord(v) && (['stickers', 'emoji'] as const).every(t => ORDERS[t].some(o => o === v[t]));

export const TAB = appSlot<LibraryTab>(APP, 'tab', 'stickers', isTab);
export const SORT = appSlot(APP, 'sort', FIRST_SORTS, isSorts);
/** The sticker or emoji whose sheet is open (its id), none: the grid. */
export const DETAIL = appSlot<string | null>(APP, 'detail', null, orNull(isString));
